-- Rollback test for 20261223060000_shared_memory_finish: finishing removes the owner's open item,
-- keeps the outcome for 36 hours, never touches another org or user, works at the item cap,
-- refuses bad input by name, and is callable by the service role only.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_project text := 'chan_qa' || v_tag;
  v_owner uuid := gen_random_uuid();
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_res jsonb;
  v_rows integer;
  v_message text;
  v_expires timestamptz;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_owner, 'qa-memory-finish-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA MF A', 'qa-mfa-' || v_tag) RETURNING id INTO v_tenant_a;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA MF B', 'qa-mfb-' || v_tag) RETURNING id INTO v_tenant_b;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_tenant_a, v_owner, 'owner'), (v_tenant_b, v_owner, 'owner');
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, claude_project_id)
  VALUES (v_tenant_a, v_owner, 'לילו', 'לילו', 'session_abc123', v_project);

  PERFORM public.team_memory_write(v_tenant_a, v_owner, 'medium', 'open.pr-1', 'PR 1', 'cto');
  PERFORM public.team_memory_write(v_tenant_b, v_owner, 'medium', 'open.pr-1', 'PR 1', 'cto');

  -- The project closes what another agent opened, in its own org only.
  v_res := public.claude_project_finish(v_project, 'pr-1', ' מוזג ');
  IF (v_res -> 0 ->> 'closed_open_item')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'the open item must be closed, got %', v_res;
  END IF;
  SELECT expires_at INTO v_expires FROM public.carmen_shared_memory
  WHERE tenant_id = v_tenant_a AND user_id = v_owner AND key = 'done.pr-1'
    AND content = 'מוזג' AND source_label = 'לילו';
  IF v_expires IS NULL OR v_expires > now() + interval '37 hours' THEN
    RAISE EXCEPTION 'the outcome must stay for 36 hours, got %', v_expires;
  END IF;
  SELECT count(*) INTO v_rows FROM public.carmen_shared_memory
  WHERE user_id = v_owner AND key = 'open.pr-1';
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'only org B may still hold the open item, got % rows', v_rows;
  END IF;

  -- Finishing again, or something nobody opened, records the outcome and says so.
  v_res := public.team_memory_finish(v_tenant_a, v_owner, 'done.pr-1', 'שוב', 'cursor');
  IF (v_res ->> 'closed_open_item')::boolean IS NOT FALSE OR v_res ->> 'key' <> 'done.pr-1' THEN
    RAISE EXCEPTION 'a second finish must close nothing, got %', v_res;
  END IF;

  -- A full memory never blocks a finish.
  FOR v_rows IN 1..public.carmen_shared_memory_max_items() LOOP
    PERFORM public.team_memory_write(v_tenant_a, v_owner, 'medium', 'item.' || v_rows, 'v', 'cto');
  END LOOP;
  PERFORM public.team_memory_finish(v_tenant_a, v_owner, 'late', 'הסתיים', 'cto');

  -- Bad input is refused by name.
  BEGIN
    PERFORM public.team_memory_finish(v_tenant_a, v_owner, 'Bad Key', 'x', 'cto');
    RAISE EXCEPTION 'a bad subject must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%subject % must be%' THEN
      RAISE EXCEPTION 'a bad subject must be refused by name, got %', v_message;
    END IF;
  END;
  BEGIN
    PERFORM public.team_memory_finish(v_tenant_a, gen_random_uuid(), 'pr-1', 'x', 'cto');
    RAISE EXCEPTION 'a stranger must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%not a member%' THEN
      RAISE EXCEPTION 'a stranger must be refused by name, got %', v_message;
    END IF;
  END;
  BEGIN
    PERFORM public.claude_project_finish('chan_unknown' || v_tag, 'pr-1', 'x');
    RAISE EXCEPTION 'a project without a route must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%no active route%' THEN
      RAISE EXCEPTION 'a project without a route must be refused by name, got %', v_message;
    END IF;
  END;

  -- Service role only; the shared helper is for the two functions alone.
  IF has_function_privilege('authenticated', 'public.team_memory_finish(uuid,uuid,text,text,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.claude_project_finish(text,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.claude_project_finish(text,text,text)', 'EXECUTE')
    OR has_function_privilege('service_role', 'public.carmen_shared_memory_finish(uuid,uuid,text,text,text,uuid)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.team_memory_finish(uuid,uuid,text,text,text)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'finish functions must be service-role only';
  END IF;

  RAISE NOTICE 'shared_memory_finish: all checks passed';
END
$test$;

ROLLBACK;
