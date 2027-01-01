-- 20270101095000_carmen_one_thread: the owner of a Claude project route reads one thread in time
-- order from WhatsApp, the app, a call and Claude; group messages, other projects' chats and the
-- "passed on" line stay out; a peer, an outsider, a super admin and anon read nothing. Saved app
-- messages keep the time they were first saved. Synthetic users and tenants inside one
-- transaction that is rolled back.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- The `at` times as text, 'none' for a message without one.
CREATE FUNCTION pg_temp.qa_times(p_messages jsonb)
RETURNS text
LANGUAGE sql
AS $fn$
  SELECT string_agg(coalesce(left(e->>'at', 10), 'none'), ',' ORDER BY n)
  FROM jsonb_array_elements(p_messages) WITH ORDINALITY AS m(e, n);
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_peer uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_org uuid;
  v_other_org uuid;
  v_route uuid;
  v_second_route uuid;
  v_project text := 'chan_' || v_tag;
  v_whatsapp uuid;
  v_app uuid;
  v_second_app uuid;
  v_start timestamptz := now() - interval '5 hours';
  v_messages jsonb;
  v_text text;
  v_count integer;
  v_user uuid;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-one-thread-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_peer, v_outsider, v_admin]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK one thread', 'qa-ot-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK one thread other', 'qa-ot-other-' || v_tag) RETURNING id INTO v_other_org;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_org, v_owner, 'member'), (v_org, v_peer, 'member'), (v_other_org, v_outsider, 'member');
  INSERT INTO public.user_roles (user_id, role) VALUES (v_admin, 'super_admin');

  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, claude_project_id, is_default)
  VALUES (v_org, v_owner, 'לילו', 'לילו', 'session_qa1', v_project, true) RETURNING id INTO v_route;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, claude_project_id, is_default)
  VALUES (v_org, v_owner, 'CTO', 'CTO', 'session_qa2', v_project || '2', false)
  RETURNING id INTO v_second_route;

  -- 1. The times of an app conversation's messages.
  v_messages := public.ai_conversation_stamp_messages(
    '[{"role":"user","content":"ישן"},{"role":"user","content":"כן","at":"2026-12-01T10:00:00+00:00"}]',
    '[{"role":"user","content":"ישן"},{"role":"user","content":"כן"},{"role":"user","content":"כן"}]');
  IF pg_temp.qa_times(v_messages) <> 'none,2026-12-01,' || to_char(now(), 'YYYY-MM-DD') THEN
    RAISE EXCEPTION 'times: kept ones must stay and a repeated word must get a new one, got %', v_messages;
  END IF;

  -- The app sends its list again without times and drops the oldest.
  v_messages := public.ai_conversation_stamp_messages(
    '[{"role":"user","content":"א","at":"2026-12-01T10:00:00+00:00"},{"role":"assistant","content":"ב","at":"2026-12-02T10:00:00+00:00"}]',
    '[{"role":"assistant","content":"ב"},{"role":"user","content":"ג"}]');
  IF pg_temp.qa_times(v_messages) <> '2026-12-02,' || to_char(now(), 'YYYY-MM-DD') THEN
    RAISE EXCEPTION 'times: a shortened list must keep its times, got %', v_messages;
  END IF;

  -- A message reworded in the middle is not later than the next one.
  v_messages := public.ai_conversation_stamp_messages(
    '[{"role":"user","content":"א","at":"2026-12-01T10:00:00+00:00"},{"role":"user","content":"ב","at":"2026-12-02T10:00:00+00:00"}]',
    '[{"role":"user","content":"א מתוקן"},{"role":"user","content":"ב"}]');
  IF pg_temp.qa_times(v_messages) <> '2026-12-02,2026-12-02' THEN
    RAISE EXCEPTION 'times: must not go back, got %', v_messages;
  END IF;

  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_owner, v_org, 'QA stamp', '[{"role":"user","content":"היי","at":"not a time"}]')
  RETURNING id, messages INTO v_app, v_messages;
  IF (v_messages->0->>'at')::timestamptz <> now() THEN
    RAISE EXCEPTION 'trigger: a new message must get the server''s time, got %', v_messages;
  END IF;
  UPDATE public.ai_conversations SET messages = '"not a list"' WHERE id = v_app;
  DELETE FROM public.ai_conversations WHERE id = v_app;

  -- 2. One thread, with the times written by hand. WhatsApp: a private exchange and a group message in the same conversation.
  ALTER TABLE public.ai_conversations DISABLE TRIGGER ai_conversations_stamp_messages;
  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_owner, v_org, 'WhatsApp · לילו', '[]') RETURNING id INTO v_whatsapp;
  INSERT INTO public.ai_conversation_messages
    (tenant_id, conversation_id, role, speaker, channel, content, metadata, created_at)
  VALUES
    (v_org, v_whatsapp, 'user', 'user', 'internal', 'וואטסאפ שאלה', '{"private_chat":true}', v_start),
    (v_org, v_whatsapp, 'assistant', 'claude', 'claude', 'וואטסאפ תשובה', '{"private_chat":true}', v_start + interval '1 minute'),
    (v_org, v_whatsapp, 'user', 'user', 'internal', 'הודעה בקבוצה', '{}', v_start + interval '2 minutes');

  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_owner, v_org, 'QA app', jsonb_build_array(
    jsonb_build_object('role', 'user', 'content', 'לילו מהאפליקציה', 'at', v_start + interval '3 minutes'),
    jsonb_build_object('role', 'assistant', 'content', 'העברתי ל-לילו. התשובה תגיע לכאן.', 'at', v_start + interval '4 minutes'),
    jsonb_build_object('role', 'assistant', 'content', E'רגע, אני על זה.\n\nהעברתי ללילו ⏳ התשובה תופיע כאן.', 'at', v_start + interval '4 minutes'),
    jsonb_build_object('role', 'user', 'content', 'בשיחה', 'at', v_start + interval '5 minutes'),
    jsonb_build_object('role', 'assistant', 'content', 'תשובה באפליקציה', 'at', v_start + interval '5 minutes')))
  RETURNING id INTO v_app;
  INSERT INTO public.carmen_project_requests (tenant_id, route_id, user_id, conversation_id, channel)
  VALUES (v_org, v_route, v_owner, v_app, 'app');
  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_owner, v_org, 'שיחה קולית 1.1', jsonb_build_array(
    jsonb_build_object('role', 'user', 'content', 'בשיחה', 'at', v_start + interval '6 minutes')));

  -- Left out: another project's chat, and a peer's own chat.
  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_owner, v_org, 'QA other project', '[{"role":"user","content":"CTO סודי"}]')
  RETURNING id INTO v_second_app;
  INSERT INTO public.carmen_project_requests (tenant_id, route_id, user_id, conversation_id, channel)
  VALUES (v_org, v_second_route, v_owner, v_second_app, 'app');
  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_peer, v_org, 'QA peer', '[{"role":"user","content":"של עמית"}]');

  -- What the owner wrote in Claude; the same ref twice is kept once.
  PERFORM public.claude_project_log(v_project, 'ref-1', 'כתבתי בקלוד', 'ענתה בקלוד');
  IF (public.claude_project_log(v_project, 'ref-1', 'כתבתי בקלוד', 'ענתה בקלוד')->>'saved')::int <> 0 THEN
    RAISE EXCEPTION 'log: the same ref must be kept once';
  END IF;
  SELECT count(*) INTO v_count FROM public.ai_conversation_messages m
  WHERE m.tenant_id = v_org AND m.content LIKE '%בקלוד';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'log: must be kept only in the owner''s own conversation';
  END IF;

  PERFORM pg_temp.qa_sign_in(v_owner);
  SET LOCAL ROLE authenticated;
  SELECT string_agg(t.surface || ':' || t.content, '|' ORDER BY t.n) INTO v_text
  FROM public.carmen_project_thread(v_route) WITH ORDINALITY AS t(id, surface, role, content, created_at, n);
  IF v_text IS DISTINCT FROM 'claude:ענתה בקלוד|claude:כתבתי בקלוד|call:בשיחה|app:תשובה באפליקציה'
    || '|app:מהאפליקציה|whatsapp:וואטסאפ תשובה|whatsapp:וואטסאפ שאלה' THEN
    RAISE EXCEPTION 'owner: one thread, newest first, got %', v_text;
  END IF;
  SELECT string_agg(t.content, '|') INTO v_text
  FROM public.carmen_project_thread(v_route, v_start + interval '2 minutes', 1) t;
  IF v_text IS DISTINCT FROM 'וואטסאפ תשובה' THEN
    RAISE EXCEPTION 'owner: an older page must start before p_before, got %', v_text;
  END IF;
  SELECT string_agg(t.content, '|') INTO v_text FROM public.carmen_project_thread(v_second_route) t;
  IF v_text IS DISTINCT FROM 'סודי' THEN
    RAISE EXCEPTION 'owner: a second project shows its own chat only, got %', v_text;
  END IF;
  BEGIN
    PERFORM public.claude_project_thread(v_project);
    RAISE EXCEPTION 'authenticated must not run claude_project_thread';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.claude_project_log(v_project, 'x', 'x', 'x');
    RAISE EXCEPTION 'authenticated must not run claude_project_log';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.carmen_route_thread(v_route, '-infinity', 'infinity', 5);
    RAISE EXCEPTION 'authenticated must not run carmen_route_thread';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- 3. Nobody else reads it.
  FOREACH v_user IN ARRAY ARRAY[v_peer, v_outsider, v_admin] LOOP
    PERFORM pg_temp.qa_sign_in(v_user);
    SET LOCAL ROLE authenticated;
    BEGIN
      PERFORM public.carmen_project_thread(v_route);
      RAISE EXCEPTION 'user % must not read the owner''s thread', v_user;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    RESET ROLE;
  END LOOP;
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM public.carmen_project_thread(v_route);
    RAISE EXCEPTION 'anon must not read a thread';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- 4. The project reads the same thread, oldest first, from a time on.
  SET LOCAL ROLE service_role;
  SELECT string_agg(t.content, '|' ORDER BY t.n) INTO v_text
  FROM public.claude_project_thread(v_project, v_start + interval '5 minutes')
    WITH ORDINALITY AS t(created_at, surface, role, content, n);
  RESET ROLE;
  IF v_text IS DISTINCT FROM 'בשיחה|כתבתי בקלוד|ענתה בקלוד' THEN
    RAISE EXCEPTION 'project: messages after the time, oldest first, got %', v_text;
  END IF;

  -- A project that two people have routes to is refused, so neither reads the other's.
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, claude_project_id)
  VALUES (v_org, v_peer, 'לילו', 'לילו', 'session_qa3', v_project);
  BEGIN
    PERFORM public.claude_project_thread(v_project);
    RAISE EXCEPTION 'shared project: must be refused';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%more than one owner%' THEN RAISE; END IF;
  END;
END
$test$;

ROLLBACK;
