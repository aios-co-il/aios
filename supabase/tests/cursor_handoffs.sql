-- 20261215120000_cursor_handoffs: table and RPCs are service-role only; cursor_handoff_reply
-- refuses tenant mismatches and inactive routes, prefixes messages with [Cursor agent <name>],
-- and is idempotent (exactly one queued message per handoff). Rolled back cleanly.
BEGIN;

-- Grants: table and RPCs are service-role only.
DO $test$
DECLARE
  v_fn text;
BEGIN
  IF has_table_privilege('anon', 'public.cursor_handoffs', 'SELECT')
     OR has_table_privilege('authenticated', 'public.cursor_handoffs', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.cursor_handoffs', 'SELECT') THEN
    RAISE EXCEPTION 'grants: public.cursor_handoffs must be service-role only';
  END IF;

  FOREACH v_fn IN ARRAY ARRAY[
    'public.deliver_route_session_message(uuid, uuid, uuid, text, text)',
    'public.cursor_handoff_reply(uuid, uuid, text, text, text)'
  ] LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE')
       OR has_function_privilege('authenticated', v_fn, 'EXECUTE')
       OR NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'grants: % must be service-role only', v_fn;
    END IF;
  END LOOP;
END
$test$;

-- Tenant mismatch refusal, inactive route refusal, prefixed delivery, and idempotent reply.
DO $test$
DECLARE
  v_tag text := substr(md5(random()::text), 1, 8);
  v_user uuid := gen_random_uuid();
  v_tenant_a uuid;
  v_tenant_b uuid;
  v_conversation uuid;
  v_route uuid;
  v_handoff uuid := gen_random_uuid();
  v_session text := 'session_qacursor' || v_tag;
  v_res jsonb;
  v_queued int;
  v_prompt text;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_user, 'qa-cursor-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug) VALUES ('QA Cursor A', 'qa-cursor-a-' || v_tag)
  RETURNING id INTO v_tenant_a;
  INSERT INTO public.tenants (name, slug) VALUES ('QA Cursor B', 'qa-cursor-b-' || v_tag)
  RETURNING id INTO v_tenant_b;

  INSERT INTO public.ai_conversations (tenant_id, user_id) VALUES (v_tenant_a, v_user)
  RETURNING id INTO v_conversation;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones)
  VALUES (v_tenant_a, v_user, 'QAC', 'QAC', v_session, ARRAY['0501112233'])
  RETURNING id INTO v_route;

  INSERT INTO public.cursor_handoffs
    (id, tenant_id, route_id, conversation_id, reply_session, cursor_agent_id, agent_name, task)
  VALUES (v_handoff, v_tenant_a, v_route, v_conversation, v_session, 'bc-qa-' || v_tag, 'BuildBot', 'fix bug');

  -- Tenant mismatch must be refused.
  BEGIN
    PERFORM public.cursor_handoff_reply(v_handoff, v_tenant_b, 'spoofed');
    RAISE EXCEPTION 'tenant mismatch must be refused';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%handoff not found for tenant%' THEN RAISE; END IF;
  END;

  -- Inactive route must be refused.
  UPDATE public.carmen_project_routes SET active = false WHERE id = v_route;
  BEGIN
    PERFORM public.cursor_handoff_reply(v_handoff, v_tenant_a, 'to inactive');
    RAISE EXCEPTION 'inactive route must be refused';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%not an active chat route%' THEN RAISE; END IF;
  END;
  UPDATE public.carmen_project_routes SET active = true WHERE id = v_route;

  -- First reply queues one prefixed message and marks answered.
  v_res := public.cursor_handoff_reply(v_handoff, v_tenant_a, 'All done');
  IF coalesce((v_res->>'already_answered')::boolean, true) THEN
    RAISE EXCEPTION 'first reply must not be marked already_answered';
  END IF;

  SELECT count(*), max(prompt) INTO v_queued, v_prompt
    FROM public.claude_session_messages
   WHERE tenant_id = v_tenant_a AND cloud_session_id = v_session AND status = 'queued';
  IF v_queued <> 1 THEN
    RAISE EXCEPTION 'expected 1 queued message, got %', v_queued;
  END IF;
  IF v_prompt NOT LIKE '[Cursor agent BuildBot]%All done' THEN
    RAISE EXCEPTION 'prompt must carry [Cursor agent <name>] prefix, got: %', v_prompt;
  END IF;

  -- Second reply is idempotent: returns already_answered = true and queues nothing.
  v_res := public.cursor_handoff_reply(v_handoff, v_tenant_a, 'Duplicate');
  IF NOT coalesce((v_res->>'already_answered')::boolean, false) THEN
    RAISE EXCEPTION 'second reply must return already_answered = true';
  END IF;
  IF (SELECT count(*) FROM public.claude_session_messages
       WHERE tenant_id = v_tenant_a AND cloud_session_id = v_session) <> 1 THEN
    RAISE EXCEPTION 'idempotent second reply must queue nothing';
  END IF;

  RAISE NOTICE 'cursor_handoffs: all checks passed';
END
$test$;

ROLLBACK;
