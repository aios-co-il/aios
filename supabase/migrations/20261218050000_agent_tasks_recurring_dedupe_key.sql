-- create_agent_task dedupe (#2418): two concurrent creates of the same
-- recurring schedule both passed the app's read-then-insert check. The key is
-- set only by create_agent_task and existing rows keep NULL, so the index
-- builds whatever duplicates already exist; it covers enabled rows only, so a
-- disabled copy never blocks re-creating the schedule.
ALTER TABLE public.agent_tasks
  ADD COLUMN IF NOT EXISTS recurring_dedupe_key text;

COMMENT ON COLUMN public.agent_tasks.recurring_dedupe_key IS
  'sha256 of agent, creator, cron, timezone, delivery chat and normalized title for recurring tasks created by create_agent_task; unique per tenant among enabled rows. Cleared by agent_tasks_recurring_dedupe_key_guard.';

-- One enabled recurring task per tenant and dedupe key.
CREATE UNIQUE INDEX IF NOT EXISTS agent_tasks_recurring_dedupe_uniq
  ON public.agent_tasks (tenant_id, recurring_dedupe_key)
  WHERE enabled AND recurring_dedupe_key IS NOT NULL;

-- Keeps the key true to the row: only the service role (create_agent_task)
-- may write it, and editing any hashed field clears it, so an edited task
-- never holds the slot of the schedule it used to be.
CREATE OR REPLACE FUNCTION public.agent_tasks_recurring_dedupe_key_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF coalesce(auth.jwt() ->> 'role', auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    NEW.recurring_dedupe_key := NULL;
  ELSIF TG_OP = 'UPDATE' AND (
    NEW.agent_id IS DISTINCT FROM OLD.agent_id
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.cron_expression IS DISTINCT FROM OLD.cron_expression
    OR NEW.timezone IS DISTINCT FROM OLD.timezone
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.schedule_type IS DISTINCT FROM OLD.schedule_type
    OR (NEW.result -> 'notify' ->> 'chat_id') IS DISTINCT FROM (OLD.result -> 'notify' ->> 'chat_id')
  ) THEN
    NEW.recurring_dedupe_key := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS agent_tasks_recurring_dedupe_key_guard ON public.agent_tasks;
CREATE TRIGGER agent_tasks_recurring_dedupe_key_guard
  BEFORE INSERT OR UPDATE ON public.agent_tasks
  FOR EACH ROW EXECUTE FUNCTION public.agent_tasks_recurring_dedupe_key_guard();
