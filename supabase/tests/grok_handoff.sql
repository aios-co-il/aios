-- 20261215110000_grok_handoff: grok_handoff and grok_handoff_reply are service-role only;
-- grok_handoff refuses an empty task, a session that is no active route's, and missing Vault
-- secrets; grok_handoff_reply queues Grok's answer into the hand-off's own session and marks it
-- answered. The transaction is rolled back.
BEGIN;

-- Who may call them: the service role only.
DO $test$
DECLARE
  v_fn text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.grok_handoff(text, text, text, text)',
    'public.grok_handoff_reply(uuid, text)'
  ] LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE')
       OR has_function_privilege('authenticated', v_fn, 'EXECUTE')
       OR NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'grants: % must be service-role only', v_fn;
    END IF;
  END LOOP;
END
$test$;

-- Refusals, then an answer queued into the asking session.
DO $test$
DECLARE
  v_tag text := substr(md5(random()::text), 1, 8);
  v_user uuid := gen_random_uuid();
  v_tenant uuid;
  v_conversation uuid;
  v_route uuid;
  v_handoff uuid := gen_random_uuid();
  v_session text := 'session_qagrok' || v_tag;
  v_message text;
  v_queued int;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_user, 'qa-grok-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK grok', 'qa-grok-' || v_tag)
  RETURNING id INTO v_tenant;
  INSERT INTO public.ai_conversations (tenant_id, user_id) VALUES (v_tenant, v_user)
  RETURNING id INTO v_conversation;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones)
  VALUES (v_tenant, v_user, 'QAG', 'QAG', v_session, ARRAY['0501112233'])
  RETURNING id INTO v_route;
  INSERT INTO public.carmen_project_requests
    (tenant_id, route_id, user_id, conversation_id, channel)
  VALUES (v_tenant, v_route, v_user, v_conversation, 'app');

  BEGIN
    PERFORM public.grok_handoff('QA', '  ', NULL, v_session);
    RAISE EXCEPTION 'an empty task must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'grok_handoff: the task is empty%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.grok_handoff('QA', 'do it', NULL, 'session_nosuch' || v_tag);
    RAISE EXCEPTION 'an unknown session must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%is not the session of an active project route%' THEN RAISE; END IF;
  END;

  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
     WHERE name IN ('grok_handoff_webhook_url', 'grok_handoff_webhook_auth')
  ) THEN
    BEGIN
      PERFORM public.grok_handoff('QA', 'do it', NULL, v_session);
      RAISE EXCEPTION 'missing Vault secrets must be refused';
    EXCEPTION WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
      IF v_message NOT LIKE '%are not set%' THEN RAISE; END IF;
    END;
  END IF;

  INSERT INTO public.grok_handoffs
    (id, tenant_id, route_id, conversation_id, from_label, task, reply_session)
  VALUES (v_handoff, v_tenant, v_route, v_conversation, 'QA', 'do it', v_session);

  PERFORM public.grok_handoff_reply(v_handoff, 'done');

  SELECT count(*) INTO v_queued
    FROM public.claude_session_messages
   WHERE tenant_id = v_tenant AND cloud_session_id = v_session AND status = 'queued'
     AND prompt LIKE '%Grok answer to request ' || v_handoff || '%done';
  IF v_queued <> 1 THEN
    RAISE EXCEPTION 'the answer must be queued once into the asking session, got %', v_queued;
  END IF;
  IF (SELECT status FROM public.grok_handoffs WHERE id = v_handoff) <> 'answered' THEN
    RAISE EXCEPTION 'the hand-off must be marked answered';
  END IF;

  BEGIN
    PERFORM public.grok_handoff_reply(v_handoff, 'again');
    RAISE EXCEPTION 'a second answer to the same request must be refused';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%already answered%' THEN
      RAISE;
    END IF;
  END;
  IF (SELECT count(*) FROM public.claude_session_messages
       WHERE tenant_id = v_tenant AND cloud_session_id = v_session) <> 1 THEN
    RAISE EXCEPTION 'a refused second answer must queue nothing';
  END IF;

  RAISE NOTICE 'grok_handoff: all checks passed';
END
$test$;

ROLLBACK;
