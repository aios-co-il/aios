-- agent_tasks writer guard (20261225060000_agent_tasks_writer_guard): a signed-in
-- user's write keeps the task's true author and its server-set result fields.
-- Synthetic rows inside one transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_agent uuid;
  v_tenant uuid;
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_task uuid;
  v_by uuid;
  v_sql text;
  v_notify jsonb := '{"notify":{"chat_id":"1@c.us"},"reminder_delivery":{"message":"hi"}}';
BEGIN
  SELECT id, tenant_id INTO v_agent, v_tenant FROM public.ai_agents ORDER BY id LIMIT 1;
  IF v_agent IS NULL THEN RAISE EXCEPTION 'Requires an agent'; END IF;

  -- The server sets the author and the destination.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title, created_by, result)
  VALUES (v_agent, v_tenant, 'QA ROLLBACK guard', v_owner, v_notify) RETURNING id INTO v_task;

  PERFORM set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', v_member)::text, true);

  -- Refused: another author, or a server-set field added or changed.
  FOREACH v_sql IN ARRAY ARRAY[
    format('INSERT INTO public.agent_tasks (agent_id, tenant_id, title, created_by) VALUES (%L, %L, ''x'', %L)', v_agent, v_tenant, v_owner),
    format('INSERT INTO public.agent_tasks (agent_id, tenant_id, title, result) VALUES (%L, %L, ''x'', %L)', v_agent, v_tenant, v_notify),
    format('INSERT INTO public.agent_tasks (agent_id, tenant_id, title, result) VALUES (%L, %L, ''x'', ''{"campaign_shutdown_job":{}}'')', v_agent, v_tenant),
    format('UPDATE public.agent_tasks SET created_by = gen_random_uuid() WHERE id = %L', v_task),
    format('UPDATE public.agent_tasks SET result = jsonb_set(result, ''{notify,chat_id}'', ''"2@c.us"'') WHERE id = %L', v_task),
    format('UPDATE public.agent_tasks SET result = jsonb_set(result, ''{reminder_delivery,message}'', ''"x"'') WHERE id = %L', v_task)
  ] LOOP
    BEGIN
      EXECUTE v_sql;
      RAISE EXCEPTION 'must be refused: %', v_sql;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
  END LOOP;

  -- A new task without an author belongs to its writer.
  INSERT INTO public.agent_tasks (agent_id, tenant_id, title) VALUES (v_agent, v_tenant, 'QA ROLLBACK own')
  RETURNING created_by INTO v_by;
  IF v_by IS DISTINCT FROM v_member THEN RAISE EXCEPTION 'a new task must belong to its writer'; END IF;

  -- What the screens do: pause, rerun and clear a colleague's task; it stays theirs.
  UPDATE public.agent_tasks SET enabled = false, status = 'pending',
    result = v_notify || '{"conversation_history":[],"total_tool_calls":0}'
  WHERE id = v_task RETURNING created_by INTO v_by;
  IF v_by IS DISTINCT FROM v_owner THEN RAISE EXCEPTION 'a rerun must keep the author'; END IF;
  UPDATE public.agent_tasks SET result = NULL WHERE id = v_task RETURNING created_by INTO v_by;
  IF v_by IS DISTINCT FROM v_owner THEN RAISE EXCEPTION 'clearing the result must keep the author'; END IF;

  -- Changing what it does, or the conversation it resumes, makes the editor its author.
  UPDATE public.agent_tasks SET description = 'other work' WHERE id = v_task RETURNING created_by INTO v_by;
  IF v_by IS DISTINCT FROM v_member THEN RAISE EXCEPTION 'an edit must move the task to its editor'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  UPDATE public.agent_tasks SET created_by = v_owner WHERE id = v_task;
  PERFORM set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', v_member)::text, true);
  UPDATE public.agent_tasks SET result = '{"conversation_history":[{"role":"user","content":"x"}]}'
  WHERE id = v_task RETURNING created_by INTO v_by;
  IF v_by IS DISTINCT FROM v_member THEN RAISE EXCEPTION 'a new conversation must move the task to its writer'; END IF;

  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;
SELECT 'agent_tasks writer guard: true author and server-set destination' AS result;
ROLLBACK;
