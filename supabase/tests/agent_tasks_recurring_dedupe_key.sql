-- agent_tasks recurring dedupe key (20261218050000_agent_tasks_recurring_dedupe_key):
-- the partial unique index and the trigger that keeps the key true to the row.
-- Synthetic rows inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_agent uuid;
  v_tenant uuid;
  v_other_tenant uuid;
  v_first uuid;
  v_edited uuid;
  v_key text;
BEGIN
  SELECT id, tenant_id INTO v_agent, v_tenant FROM public.ai_agents ORDER BY id LIMIT 1;
  IF v_agent IS NULL THEN RAISE EXCEPTION 'Requires an agent'; END IF;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK dedupe other', 'qa-dedupe-other-' || v_tag) RETURNING id INTO v_other_tenant;

  -- create_agent_task writes with the service role.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK daily', 'pending', 'recurring', '30 7 * * *', true, 'qa-rollback-key')
  RETURNING id INTO v_first;

  -- A second enabled row with the same key is the race the index closes.
  BEGIN
    INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
    VALUES (v_agent, v_tenant, 'QA ROLLBACK daily', 'pending', 'recurring', '30 7 * * *', true, 'qa-rollback-key');
    RAISE EXCEPTION 'a second enabled task with the same dedupe key must be rejected';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- The same key in another tenant, disabled copies and rows without a key are not constrained.
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
  VALUES (v_agent, v_other_tenant, 'QA ROLLBACK daily', 'pending', 'recurring', '30 7 * * *', true, 'qa-rollback-key'),
         (v_agent, v_tenant, 'QA ROLLBACK disabled copy', 'pending', 'recurring', '30 7 * * *', false, 'qa-rollback-key');
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK legacy', 'pending', 'recurring', '30 7 * * *', true),
         (v_agent, v_tenant, 'QA ROLLBACK legacy', 'pending', 'recurring', '30 7 * * *', true);

  -- Unrelated edits keep the key; editing a hashed field clears it.
  UPDATE public.agent_tasks SET priority = 3, next_run = now() WHERE id = v_first
  RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS DISTINCT FROM 'qa-rollback-key' THEN
    RAISE EXCEPTION 'an edit outside the hashed fields must keep the key, got %', v_key;
  END IF;
  UPDATE public.agent_tasks SET title = 'QA ROLLBACK renamed' WHERE id = v_first
  RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'a title edit must clear the key'; END IF;

  -- The renamed task no longer holds the slot: the old schedule can be created again.
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK daily', 'pending', 'recurring', '30 7 * * *', true, 'qa-rollback-key')
  RETURNING id INTO v_edited;

  -- Each other hashed field clears the key too.
  UPDATE public.agent_tasks SET cron_expression = '0 8 * * *' WHERE id = v_edited RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'a cron edit must clear the key'; END IF;
  UPDATE public.agent_tasks SET recurring_dedupe_key = 'k' WHERE id = v_edited;
  UPDATE public.agent_tasks SET timezone = 'UTC' WHERE id = v_edited RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'a timezone edit must clear the key'; END IF;
  UPDATE public.agent_tasks SET recurring_dedupe_key = 'k' WHERE id = v_edited;
  UPDATE public.agent_tasks SET created_by = gen_random_uuid() WHERE id = v_edited RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'a created_by edit must clear the key'; END IF;
  UPDATE public.agent_tasks SET recurring_dedupe_key = 'k' WHERE id = v_edited;
  UPDATE public.agent_tasks SET schedule_type = 'once' WHERE id = v_edited RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'a schedule_type edit must clear the key'; END IF;
  UPDATE public.agent_tasks SET recurring_dedupe_key = 'k' WHERE id = v_edited;
  UPDATE public.agent_tasks SET result = '{"notify":{"chat_id":"120363@g.us"}}'::jsonb WHERE id = v_edited
  RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'a delivery chat edit must clear the key'; END IF;

  -- Signed-in users (PostgREST as authenticated) can neither set nor keep a key.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, status, schedule_type, cron_expression, enabled, recurring_dedupe_key)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK user', 'pending', 'recurring', '0 9 * * *', true, 'qa-user-key')
  RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'an authenticated insert must not set the key'; END IF;
  UPDATE public.agent_tasks SET recurring_dedupe_key = 'qa-stolen-key' WHERE id = v_edited
  RETURNING recurring_dedupe_key INTO v_key;
  IF v_key IS NOT NULL THEN RAISE EXCEPTION 'an authenticated update must not set the key'; END IF;

  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;
SELECT 'agent_tasks recurring dedupe key: unique per tenant among enabled rows, cleared on edit, service-role only' AS result;
ROLLBACK;
