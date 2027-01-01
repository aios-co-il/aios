-- ai_conversation_messages and agent_channel_sessions are read by the conversation's owner and a
-- super admin only, and written by the backend only. Synthetic users and orgs, rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag        text := replace(gen_random_uuid()::text, '-', '');
  v_owner      uuid := gen_random_uuid();
  v_colleague  uuid := gen_random_uuid();
  v_org_admin  uuid := gen_random_uuid();
  v_outsider   uuid := gen_random_uuid();
  v_super      uuid := gen_random_uuid();
  v_org        uuid;
  v_other_org  uuid;
  v_agent      uuid;
  v_route      uuid;
  v_chat       uuid;
  v_colleague_chat uuid;
  v_other_org_chat uuid;
  v_message    uuid;
  v_case       record;
  v_table      text;
  v_statement  text;
  v_rows       bigint;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-follow-owner-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_colleague, v_org_admin, v_outsider, v_super]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK', 'qa-follow-owner-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-follow-owner-other-' || v_tag) RETURNING id INTO v_other_org;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_org, v_owner, 'admin'), (v_other_org, v_owner, 'admin'),
    (v_org, v_colleague, 'campaigner'), (v_org, v_org_admin, 'owner'),
    (v_other_org, v_outsider, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_super, 'super_admin', NULL);
  INSERT INTO public.user_active_tenant (user_id, tenant_id)
  VALUES (v_owner, v_org), (v_colleague, v_org), (v_org_admin, v_org), (v_outsider, v_other_org)
  ON CONFLICT (user_id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id;

  INSERT INTO public.ai_conversations (tenant_id, user_id, title)
  VALUES (v_org, v_owner, 'QA') RETURNING id INTO v_chat;
  INSERT INTO public.ai_conversations (tenant_id, user_id, title)
  VALUES (v_org, v_colleague, 'QA') RETURNING id INTO v_colleague_chat;
  INSERT INTO public.ai_conversations (tenant_id, user_id, title)
  VALUES (v_other_org, v_owner, 'QA') RETURNING id INTO v_other_org_chat;
  INSERT INTO public.ai_conversation_messages (tenant_id, conversation_id, role, content)
  VALUES (v_org, v_chat, 'user', 'owner asks'), (v_org, v_chat, 'assistant', 'owner is answered'),
    (v_org, v_colleague_chat, 'user', 'colleague asks'),
    (v_other_org, v_other_org_chat, 'user', 'owner asks elsewhere');
  SELECT id INTO v_message FROM public.ai_conversation_messages WHERE conversation_id = v_chat LIMIT 1;

  INSERT INTO public.ai_agents (tenant_id, name) VALUES (v_org, 'QA') RETURNING id INTO v_agent;
  INSERT INTO public.agent_brain_routes (tenant_id, agent_id, slug, label, route_type)
  VALUES (v_org, v_agent, 'qa-' || v_tag, 'QA', 'internal') RETURNING id INTO v_route;
  INSERT INTO public.agent_channel_sessions (tenant_id, conversation_id, brain_route_id, provider)
  VALUES (v_org, v_chat, v_route, 'qa'), (v_org, v_colleague_chat, v_route, 'qa');

  -- Who reads what, with the owner working in v_org.
  FOR v_case IN
    SELECT * FROM (VALUES
      ('owner', v_owner, 2, 0, 1),
      ('colleague', v_colleague, 0, 1, 1),
      ('org owner', v_org_admin, 0, 0, 0),
      ('member of another org', v_outsider, 0, 0, 0),
      ('super admin', v_super, 2, 1, 2)
    ) AS t(who, user_id, owner_messages, colleague_messages, sessions)
  LOOP
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_case.user_id, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO v_rows FROM public.ai_conversation_messages WHERE conversation_id = v_chat;
    IF v_rows <> v_case.owner_messages THEN
      RAISE EXCEPTION '% reads % of the owner''s messages, not %', v_case.who, v_rows, v_case.owner_messages;
    END IF;
    SELECT count(*) INTO v_rows
    FROM public.ai_conversation_messages WHERE conversation_id = v_colleague_chat;
    IF v_rows <> v_case.colleague_messages THEN
      RAISE EXCEPTION '% reads % of the colleague''s messages, not %', v_case.who, v_rows, v_case.colleague_messages;
    END IF;
    SELECT count(*) INTO v_rows FROM public.agent_channel_sessions WHERE tenant_id = v_org;
    IF v_rows <> v_case.sessions THEN
      RAISE EXCEPTION '% reads % channel sessions, not %', v_case.who, v_rows, v_case.sessions;
    END IF;
    RESET ROLE;
  END LOOP;

  -- The owner's chats follow the organization they work in, as ai_conversations does.
  UPDATE public.user_active_tenant SET tenant_id = v_other_org WHERE user_id = v_owner;
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.ai_conversation_messages;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the owner reads % messages in their other organization, not 1', v_rows;
  END IF;
  RESET ROLE;
  UPDATE public.user_active_tenant SET tenant_id = v_org WHERE user_id = v_owner;

  -- Nobody signed in writes these rows, the owner included.
  FOREACH v_statement IN ARRAY ARRAY[
    format('INSERT INTO public.ai_conversation_messages (tenant_id, conversation_id, role, content) VALUES (%L, %L, ''assistant'', ''x'')', v_org, v_chat),
    format('UPDATE public.ai_conversation_messages SET content = ''x'' WHERE id = %L', v_message),
    format('DELETE FROM public.ai_conversation_messages WHERE id = %L', v_message),
    format('INSERT INTO public.agent_channel_sessions (tenant_id, conversation_id, brain_route_id, provider) VALUES (%L, %L, %L, ''x'')', v_org, v_chat, v_route),
    format('UPDATE public.agent_channel_sessions SET status = ''x'' WHERE conversation_id = %L', v_chat),
    format('DELETE FROM public.agent_channel_sessions WHERE conversation_id = %L', v_chat)
  ] LOOP
    BEGIN
      SET LOCAL ROLE authenticated;
      EXECUTE v_statement;
      RAISE EXCEPTION 'a signed-in user ran: %', v_statement;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL; -- expected; the subtransaction also restores the role
    END;
  END LOOP;

  -- A visitor who is not signed in has no access at all.
  FOREACH v_table IN ARRAY ARRAY['public.ai_conversation_messages', 'public.agent_channel_sessions'] LOOP
    IF has_table_privilege('anon', v_table, 'SELECT, INSERT, UPDATE, DELETE') THEN
      RAISE EXCEPTION 'anon still has a grant on %', v_table;
    END IF;
  END LOOP;

  -- The backend still reads and writes every row.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  SET LOCAL ROLE service_role;
  INSERT INTO public.ai_conversation_messages (tenant_id, conversation_id, role, channel, content, metadata)
  VALUES (v_org, v_chat, 'assistant', 'claude', 'from the project', '{"project_request_id": "qa"}');
  UPDATE public.agent_channel_sessions SET status = 'idle' WHERE conversation_id = v_chat;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the service role updated % channel sessions, not 1', v_rows;
  END IF;
  RESET ROLE;

  -- The phone app's poll returns that answer to the owner and nothing to a colleague.
  FOR v_case IN SELECT * FROM (VALUES (v_owner, 1), (v_colleague, 0)) AS t(user_id, answers) LOOP
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_case.user_id, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO v_rows
    FROM public.carmen_project_replies(v_org, v_chat, now() - interval '1 hour');
    IF v_rows <> v_case.answers THEN
      RAISE EXCEPTION 'carmen_project_replies returned % answers, not %', v_rows, v_case.answers;
    END IF;
    RESET ROLE;
  END LOOP;
END;
$test$;

ROLLBACK;
