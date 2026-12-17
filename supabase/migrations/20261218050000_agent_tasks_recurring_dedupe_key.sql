-- create_agent_task dedupe (#2418): two concurrent creates of the same
-- recurring schedule both passed the app's read-then-insert check. The key is
-- set only by create_agent_task and existing rows keep NULL, so the index
-- builds whatever duplicates already exist; it covers enabled rows only, so a
-- disabled copy never blocks re-creating the schedule.
ALTER TABLE public.agent_tasks
  ADD COLUMN IF NOT EXISTS recurring_dedupe_key text;

COMMENT ON COLUMN public.agent_tasks.recurring_dedupe_key IS
  'sha256 of agent, creator, cron, timezone, delivery chat and normalized title for recurring tasks created by create_agent_task; unique per tenant among enabled rows.';

-- One enabled recurring task per tenant and dedupe key.
CREATE UNIQUE INDEX IF NOT EXISTS agent_tasks_recurring_dedupe_uniq
  ON public.agent_tasks (tenant_id, recurring_dedupe_key)
  WHERE enabled AND recurring_dedupe_key IS NOT NULL;
