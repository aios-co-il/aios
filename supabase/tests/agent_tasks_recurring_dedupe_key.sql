-- agent_tasks recurring dedupe key (20261218050000_agent_tasks_recurring_dedupe_key):
-- synthetic rows inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_agent uuid;
  v_tenant uuid;
  v_first uuid;
BEGIN
  SELECT id, tenant_id INTO v_agent, v_tenant FROM public.ai_agents ORDER BY id LIMIT 1;
  IF v_agent IS NULL THEN RAISE EXCEPTION 'Requires an agent'; END IF;

  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK daily', 'pending', 'recurring', '30 7 * * *', true, 'qa-rollback-key')
  RETURNING id INTO v_first;

  -- A second enabled row with the same key is the race the index closes.
  BEGIN
    INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
    VALUES (v_agent, v_tenant, 'QA ROLLBACK daily copy', 'pending', 'recurring', '30 7 * * *', true, 'qa-rollback-key');
    RAISE EXCEPTION 'a second enabled task with the same dedupe key must be rejected';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- Disabled copies and rows without a key are not constrained.
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK disabled copy', 'pending', 'recurring', '30 7 * * *', false, 'qa-rollback-key');
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK legacy', 'pending', 'recurring', '30 7 * * *', true),
         (v_agent, v_tenant, 'QA ROLLBACK legacy', 'pending', 'recurring', '30 7 * * *', true);

  -- Disabling the holder frees the key for a new enabled task.
  UPDATE public.agent_tasks SET enabled = false WHERE id = v_first;
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK re-created', 'pending', 'recurring', '30 7 * * *', true, 'qa-rollback-key');
END
$test$;
SELECT 'agent_tasks recurring dedupe key: unique among enabled rows only' AS result;
ROLLBACK;
