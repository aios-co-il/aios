-- agent_tasks: a task keeps its author and its server-set result fields.
-- For a signed-in user's own write:
-- - a new task belongs to them, and carries no server-set result fields;
-- - created_by cannot be set to someone else;
-- - whoever changes what a task does becomes its author;
-- - the server-set result fields may be kept or dropped, not changed.
-- Writes by the service role and by SQL without a user are unchanged.
-- No row changes.
-- Checks a signed-in user's write by the rules above.
CREATE OR REPLACE FUNCTION public.agent_tasks_writer_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_key text;
BEGIN
  IF coalesce(auth.jwt() ->> 'role', auth.role(), '') NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.created_by IS NOT NULL AND NEW.created_by IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'agent_tasks.created_by must be the signed-in user' USING ERRCODE = '42501';
    END IF;
    NEW.created_by := v_uid;
  ELSE
    IF NEW.created_by IS DISTINCT FROM OLD.created_by AND NEW.created_by IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'agent_tasks.created_by must be the signed-in user' USING ERRCODE = '42501';
    END IF;
    IF (NEW.title, NEW.description, NEW.agent_id, NEW.task_skills, NEW.task_mode, NEW.parallel_subtasks)
       IS DISTINCT FROM
       (OLD.title, OLD.description, OLD.agent_id, OLD.task_skills, OLD.task_mode, OLD.parallel_subtasks)
       -- The saved conversation a run resumes from; clearing it changes nothing.
       OR (coalesce(NEW.result -> 'conversation_history', '[]'::jsonb) NOT IN
             ('[]'::jsonb, coalesce(OLD.result -> 'conversation_history', '[]'::jsonb))) THEN
      NEW.created_by := v_uid;
    END IF;
  END IF;

  IF jsonb_typeof(NEW.result) = 'object' THEN
    FOREACH v_key IN ARRAY ARRAY['notify', 'reminder_delivery', 'campaign_shutdown_job'] LOOP
      IF NEW.result ? v_key
         AND (TG_OP = 'INSERT' OR (NEW.result -> v_key) IS DISTINCT FROM (OLD.result -> v_key)) THEN
        RAISE EXCEPTION 'agent_tasks.result.% is set by the server', v_key USING ERRCODE = '42501';
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS agent_tasks_writer_guard ON public.agent_tasks;
CREATE TRIGGER agent_tasks_writer_guard
  BEFORE INSERT OR UPDATE ON public.agent_tasks
  FOR EACH ROW EXECUTE FUNCTION public.agent_tasks_writer_guard();
