-- 20270101170000_own_claude_thread: a member with their own Claude reads one thread in time order
-- from WhatsApp, the app, a call and Claude. Another person who may write to the same Claude, a
-- peer, an outsider, a super admin and anon stay out, and the Claude can't reach the thread while
-- another person's message can be answered. Synthetic users and orgs, rolled back.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_helper uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_org uuid;
  v_other_org uuid;
  v_line uuid;
  v_private_line uuid;
  v_link uuid;
  v_route uuid;
  v_app uuid;
  v_start timestamptz := now() - interval '5 hours';
  v_text text;
  v_count integer;
  v_user uuid;
  v_saved jsonb;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-own-thread-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_helper, v_outsider, v_admin]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own thread', 'qa-own-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own thread other', 'qa-own-other-' || v_tag) RETURNING id INTO v_other_org;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_org, v_owner, 'member'), (v_org, v_helper, 'admin'), (v_other_org, v_owner, 'member'),
    (v_other_org, v_outsider, 'member');
  INSERT INTO public.user_roles (user_id, role) VALUES (v_admin, 'super_admin');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_org, true);
  -- The helper's phone is set; the owner's is the one left.
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone)
  VALUES (v_org, v_helper, '972500000002');

  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_org, 'manus_wa', true) RETURNING id INTO v_line;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active, user_id, connection_visibility)
  VALUES (v_org, 'manus_wa', true, v_helper, 'private') RETURNING id INTO v_private_line;
  INSERT INTO public.tenant_claude_links
    (tenant_id, user_id, label, integration_id, fire_url_secret, fire_token_secret, status)
  VALUES (v_org, v_owner, 'WhatsApp', v_line, 'claude_fire_url_qa', 'claude_fire_token_qa', 'active')
  RETURNING id INTO v_link;
  INSERT INTO public.tenant_claude_routes (tenant_id, link_id, wake_word, label, allowed_phones)
  VALUES (v_org, v_link, 'זומי', 'זומי', ARRAY['0500000001', '972500000002'])
  RETURNING id INTO v_route;

  INSERT INTO public.chat_messages
    (tenant_id, integration_id, sender_phone, direction, message_text, created_at, provider, is_blocked)
  SELECT v_org, line, phone, dir, said, v_start + minutes * interval '1 minute', 'manus_wa', blocked
  FROM (VALUES
    (v_line, '972500000001', 'inbound', 'זומי, מה פתוח?', 1, false),
    (v_line, '972500000001', 'outbound', 'נשאר החוזה', 2, false),
    (v_line, '972500000001', 'outbound', 'נשאר החוזה', 3, false),
    (v_line, '972500000001', 'inbound', 'הודעה חסומה', 4, true),
    (v_line, '0500000001', 'inbound', 'החוזה נחתם', 5, false),
    (v_line, '972500000002', 'inbound', 'זומי, סוד של העוזר', 6, false),
    (v_private_line, '972500000001', 'inbound', 'פרטי לבעל הקו', 7, false)
  ) AS m(line, phone, dir, said, minutes, blocked);

  -- The times are written by hand.
  ALTER TABLE public.ai_conversations DISABLE TRIGGER ai_conversations_stamp_messages;
  INSERT INTO public.ai_conversations (tenant_id, user_id, title, messages) VALUES
    (v_org, v_owner, 'שיחה קולית · בדיקה', jsonb_build_array(
      jsonb_build_object('role', 'user', 'content', 'בקול', 'at', v_start + interval '20 minutes'))),
    (v_org, v_helper, 'של העוזר', jsonb_build_array(
      jsonb_build_object('role', 'user', 'content', 'צ׳אט של העוזר', 'at', v_start))),
    (v_other_org, v_owner, 'ארגון אחר', jsonb_build_array(
      jsonb_build_object('role', 'user', 'content', 'בארגון אחר', 'at', v_start)));
  INSERT INTO public.ai_conversations (tenant_id, user_id, title, messages)
  VALUES (v_org, v_owner, 'באפליקציה', jsonb_build_array(
    jsonb_build_object('role', 'user', 'content', 'מה ביומן?', 'at', v_start + interval '10 minutes'),
    jsonb_build_object('role', 'assistant', 'content', 'העברתי לזומי ⏳ התשובה תופיע כאן.',
      'at', v_start + interval '11 minutes'),
    jsonb_build_object('role', 'assistant', 'content', 'פגישה ב-10', 'at', v_start + interval '12 minutes')))
  RETURNING id INTO v_app;

  -- 1. The owner types in Claude, once although it is sent twice.
  v_saved := public.own_claude_thread_log(v_org, v_owner, 'qa-1', 'כתבתי בקלוד', 'קיבלתי');
  v_saved := public.own_claude_thread_log(v_org, v_owner, 'qa-1', 'כתבתי בקלוד', 'קיבלתי');
  IF v_saved ->> 'saved' <> '0' THEN
    RAISE EXCEPTION 'the same ref must be kept once, got %', v_saved;
  END IF;

  -- 2. The owner reads all of it in order, and nothing of anyone else's.
  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  SELECT string_agg(t.surface || ':' || t.content, '|' ORDER BY n DESC) INTO v_text
  FROM public.own_claude_thread(v_org) WITH ORDINALITY AS t(id, surface, role, content, created_at, n);
  IF v_text IS DISTINCT FROM 'whatsapp:זומי, מה פתוח?|whatsapp:נשאר החוזה|whatsapp:החוזה נחתם|'
    'app:מה ביומן?|app:פגישה ב-10|call:בקול|claude:כתבתי בקלוד|claude:קיבלתי' THEN
    RAISE EXCEPTION 'the owner must read their own thread in order, got %', v_text;
  END IF;
  IF public.own_claude_label(v_org) IS DISTINCT FROM 'זומי' THEN
    RAISE EXCEPTION 'the owner must see the name of their Claude';
  END IF;
  SELECT count(*) INTO v_count FROM public.own_claude_thread(v_org, v_start + interval '5 minutes');
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'p_before must bring the older messages, got %', v_count;
  END IF;
  SELECT count(*) INTO v_count FROM public.own_claude_thread(v_other_org);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'an org where the owner has no Claude must show nothing, got %', v_count;
  END IF;
  RESET ROLE;

  -- 3. Nobody else reads anything, an org admin whose phone wakes this Claude included.
  FOREACH v_user IN ARRAY ARRAY[v_helper, v_outsider, v_admin] LOOP
    PERFORM pg_temp.qa_sign_in(v_user);
    SET LOCAL ROLE authenticated;
    SELECT count(*) INTO v_count FROM public.own_claude_thread(v_org);
    IF v_count <> 0 OR public.own_claude_label(v_org) IS NOT NULL THEN
      RAISE EXCEPTION 'user % must read nothing, got %', v_user, v_count;
    END IF;
    RESET ROLE;
  END LOOP;
  PERFORM set_config('request.jwt.claims', '', true);

  -- 4. What goes with a message: only with the owner's own, from their phone or the app.
  SELECT count(*) INTO v_count FROM public.own_claude_thread_for_message(v_org, v_owner, '0500000001');
  IF v_count <> 8 THEN
    RAISE EXCEPTION 'the owner''s message must bring the thread, got %', v_count;
  END IF;
  SELECT count(*) INTO v_count FROM public.own_claude_thread_for_message(v_org, v_owner);
  IF v_count <> 8 THEN
    RAISE EXCEPTION 'the owner''s app message must bring the thread, got %', v_count;
  END IF;
  SELECT count(*) INTO v_count FROM public.own_claude_thread_for_message(v_org, v_owner, '972500000002');
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'another person''s message must bring nothing, got %', v_count;
  END IF;

  -- 5. While another person's message can be answered the Claude reaches nothing; the owner's own
  --    message, and one whose time is over, change nothing.
  SELECT count(*) INTO v_count FROM public.own_claude_thread_read(v_org, v_owner);
  IF v_count <> 8 THEN
    RAISE EXCEPTION 'the owner''s Claude must read the thread, got %', v_count;
  END IF;
  INSERT INTO public.tenant_claude_requests
    (tenant_id, route_id, integration_id, chat_phone, reply_key_hash, created_at, expires_at)
  VALUES
    (v_org, v_route, v_line, '972500000001', repeat('a', 64), now(), now() + interval '2 hours'),
    (v_org, v_route, v_line, '972500000002', repeat('b', 64), now() - interval '3 hours', now() - interval '1 hour');
  PERFORM public.own_claude_thread_read(v_org, v_owner);
  INSERT INTO public.tenant_claude_requests (tenant_id, route_id, integration_id, chat_phone, reply_key_hash)
  VALUES (v_org, v_route, v_line, '972500000002', repeat('c', 64));
  v_text := NULL;
  BEGIN
    PERFORM public.own_claude_thread_read(v_org, v_owner);
    v_text := 'read';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  BEGIN
    PERFORM public.own_claude_thread_log(v_org, v_owner, 'qa-2', 'x', 'y');
    v_text := 'log';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  IF v_text IS NOT NULL THEN
    RAISE EXCEPTION '% must be refused while another person''s message is open', v_text;
  END IF;

  -- 6. On a line that is someone else's, only what surrounds a message that woke the owner's Claude.
  INSERT INTO public.tenant_claude_requests
    (tenant_id, route_id, integration_id, chat_phone, reply_key_hash, created_at, replied_at, expires_at)
  VALUES (v_org, v_route, v_private_line, '972500000001', repeat('d', 64),
    v_start + interval '30 minutes', v_start + interval '40 minutes', v_start + interval '150 minutes');
  INSERT INTO public.chat_messages
    (tenant_id, integration_id, sender_phone, direction, message_text, created_at, provider)
  VALUES
    (v_org, v_private_line, '972500000001', 'inbound', 'זומי, תזכיר לי', v_start + interval '30 minutes', 'manus_wa'),
    (v_org, v_private_line, '972500000001', 'inbound', 'לא לזומי', v_start + interval '35 minutes', 'manus_wa'),
    (v_org, v_private_line, '972500000001', 'outbound', 'רשמתי', v_start + interval '40 minutes', 'manus_wa');
  UPDATE public.tenant_claude_links SET integration_id = v_private_line WHERE id = v_link;
  SELECT string_agg(w.content, '|' ORDER BY w.created_at) INTO v_text
  FROM public.own_claude_whatsapp(v_org, v_owner, '-infinity', 'infinity') w;
  IF v_text IS DISTINCT FROM 'זומי, תזכיר לי|רשמתי' THEN
    RAISE EXCEPTION 'someone else''s line must show only the Claude''s messages, got %', v_text;
  END IF;

  -- 7. Two phones that no one is known by: no guess, so no WhatsApp.
  DELETE FROM public.tenant_member_phones WHERE tenant_id = v_org;
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972500000001', '972500000002']
  WHERE id = v_route;
  IF public.own_claude_phone(v_org, v_owner) IS NOT NULL THEN
    RAISE EXCEPTION 'an unknown phone must not be guessed';
  END IF;
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_org, v_owner, '972500000002');
  IF public.own_claude_phone(v_org, v_owner) IS DISTINCT FROM '972500000002' THEN
    RAISE EXCEPTION 'the phone an admin set must be the member''s';
  END IF;

  -- 8. The org's switch off, or the member gone: nothing.
  UPDATE public.tenant_claude_settings SET claude_byo_enabled = false WHERE tenant_id = v_org;
  SELECT count(*) INTO v_count FROM public.own_claude_thread_for_message(v_org, v_owner);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'an org with the switch off must show nothing, got %', v_count;
  END IF;
  UPDATE public.tenant_claude_settings SET claude_byo_enabled = true WHERE tenant_id = v_org;
  DELETE FROM public.tenant_users WHERE tenant_id = v_org AND user_id = v_owner;
  SELECT count(*) INTO v_count FROM public.own_claude_thread_for_message(v_org, v_owner);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'a member who left must read nothing, got %', v_count;
  END IF;

  -- 9. Who may call what.
  IF has_function_privilege('anon', 'public.own_claude_thread(uuid, timestamptz, integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.own_claude_label(uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.own_claude_thread_read(uuid, uuid, timestamptz, integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.own_claude_thread_log(uuid, uuid, text, text, text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.own_claude_thread_for_message(uuid, uuid, text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.own_claude_messages(uuid, uuid, timestamptz, timestamptz, integer)', 'EXECUTE')
    OR has_function_privilege('service_role', 'public.own_claude_messages(uuid, uuid, timestamptz, timestamptz, integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.own_claude_whatsapp(uuid, uuid, timestamptz, timestamptz)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.ai_conversations_said(uuid[], text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.claude_log_keep(uuid, uuid, text, text, text, text)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'a function is open to a role that must not call it';
  END IF;
END;
$test$;

ROLLBACK;
