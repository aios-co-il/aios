-- 20270101164000_claude_project_reply_next: the result of an answer tells the project to bring the
-- exchange to its main chat only for the route owner's own private request; a group's message,
-- another allowed phone, another person's request and a meeting summary get nothing, and no client role may call the
-- helper. Synthetic rows inside one transaction that is rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_peer uuid := gen_random_uuid();
  v_org uuid;
  v_route uuid;
  v_campaigner uuid;
  v_conversation uuid;
  v_request uuid;
  v_case record;
  v_result jsonb;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-reply-next-' || u || '@example.invalid' FROM unnest(ARRAY[v_owner, v_peer]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK reply next', 'qa-rn-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.campaigners (tenant_id, full_name, phone) VALUES (v_org, 'QA owner', '050-111-2233')
  RETURNING id INTO v_campaigner;
  INSERT INTO public.profiles (id, email, campaigner_id)
  VALUES (v_owner, 'qa-reply-next-' || v_owner || '@example.invalid', v_campaigner)
  ON CONFLICT (id) DO UPDATE SET campaigner_id = excluded.campaigner_id;
  INSERT INTO public.ai_conversations (tenant_id, user_id) VALUES (v_org, v_owner)
  RETURNING id INTO v_conversation;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
  VALUES (v_org, v_owner, 'QA', 'QA', 'session_qa' || v_tag) RETURNING id INTO v_route;

  FOR v_case IN
    SELECT * FROM (VALUES
      ('whatsapp', v_owner, 'whatsapp', 'chat', '{"chat_id":"1@c.us","phone_number":"972501112233","is_group":false}'::jsonb, 'from WhatsApp'),
      ('app', v_owner, 'app', 'chat', null, 'from the app'),
      ('group', v_owner, 'whatsapp', 'chat', '{"chat_id":"1@g.us","phone_number":"972501112233","is_group":true}', null),
      ('another allowed phone', v_owner, 'whatsapp', 'chat', '{"chat_id":"3@c.us","phone_number":"972509998877","is_group":false}', null),
      ('someone else', v_peer, 'whatsapp', 'chat', '{"chat_id":"2@c.us","phone_number":"972501112233","is_group":false}', null),
      ('meeting summary', v_owner, 'app', 'meeting_summary', null, null)
    ) AS c(name, asker, channel, kind, target, expected)
  LOOP
    INSERT INTO public.carmen_project_requests
      (tenant_id, route_id, user_id, conversation_id, channel, kind, reply_whatsapp, summary_job)
    VALUES (v_org, v_route, v_case.asker, v_conversation, v_case.channel, v_case.kind, v_case.target,
      case when v_case.kind = 'meeting_summary' then '{}'::jsonb end)
    RETURNING id INTO v_request;
    v_result := public.claude_project_reply_next(v_request);
    IF v_case.expected IS NULL AND v_result <> '{}'::jsonb
      OR v_case.expected IS NOT NULL AND coalesce(v_result->>'next', '') NOT LIKE '%' || v_case.expected || '%' THEN
      RAISE EXCEPTION 'reply next, %: got %', v_case.name, v_result;
    END IF;
  END LOOP;

  IF has_function_privilege('authenticated', 'public.claude_project_reply_next(uuid)', 'execute')
    OR has_function_privilege('anon', 'public.claude_project_reply_next(uuid)', 'execute') THEN
    RAISE EXCEPTION 'reply next: no client role may call it';
  END IF;
  IF has_function_privilege('authenticated', 'public.claude_project_reply(uuid, text)', 'execute')
    OR has_function_privilege('authenticated', 'public.claude_project_reply(uuid, text, text[], boolean)', 'execute') THEN
    RAISE EXCEPTION 'claude_project_reply must stay with the service role';
  END IF;
  IF pg_get_functiondef('public.claude_project_reply(uuid, text)'::regprocedure) NOT LIKE '%claude_project_reply_next(%'
    OR pg_get_functiondef('public.claude_project_reply(uuid, text, text[], boolean)'::regprocedure) NOT LIKE '%claude_project_reply_next(%' THEN
    RAISE EXCEPTION 'both forms of claude_project_reply must return next';
  END IF;
END
$test$;

ROLLBACK;
