-- aios#1671 (20261208110000_carmen_voice_keeps_project_replies): a Claude project's answer
-- written into a voice call's conversation survives the app's end-of-call save, and the
-- member reads new answers of their own conversation during the call; another user, an
-- outsider and anon read none. Synthetic users and tenants inside one transaction that is
-- rolled back.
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
  v_member uuid := gen_random_uuid();
  v_peer uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_app uuid;
  v_other uuid;
  v_conversation uuid;
  v_own uuid;
  v_other_own uuid;
  v_answer text := '🧭 *PA*' || chr(10) || 'הפגישה נקבעה למחר ב-10.';
  v_transcript jsonb := '[{"role":"user","content":"לילו תקבע פגישה"},{"role":"assistant","content":"העברתי ל-PA"}]';
  v_messages jsonb;
  v_rows integer;
  v_label text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-voice-replies-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_member, v_peer, v_outsider]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK voice replies', 'qa-vr-app-' || v_tag) RETURNING id INTO v_app;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK voice replies other', 'qa-vr-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_app, v_member, 'member'),
    (v_app, v_peer, 'member'),
    (v_other, v_outsider, 'member');

  -- The call's conversation, as the brain left it, then the project's answer as
  -- carmen-project-reply writes it: a message row and the same entry appended to the jsonb.
  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_member, v_app, 'QA voice', v_transcript) RETURNING id INTO v_conversation;
  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_member, v_app, 'QA own Claude', '[]') RETURNING id INTO v_own;
  INSERT INTO public.ai_conversation_messages
    (tenant_id, conversation_id, role, speaker, channel, content, metadata)
  VALUES (v_app, v_conversation, 'assistant', 'claude', 'claude', v_answer,
    jsonb_build_object('project_label', 'PA', 'project_request_id', gen_random_uuid()));
  UPDATE public.ai_conversations
  SET messages = messages || jsonb_build_array(jsonb_build_object(
    'role', 'assistant', 'content', v_answer, 'speaker', 'claude', 'channel', 'claude'))
  WHERE id = v_conversation;

  -- During the call the member reads the answer.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*), max(r.project_label) INTO v_rows, v_label
  FROM public.carmen_project_replies(v_app, v_conversation, now() - interval '1 minute') r
  WHERE r.content = v_answer;
  IF v_rows <> 1 OR v_label IS DISTINCT FROM 'PA' THEN
    RAISE EXCEPTION 'member: the project answer must read once with its label, got % rows, %', v_rows, v_label;
  END IF;

  SELECT count(*) INTO v_rows
  FROM public.carmen_project_replies(v_app, v_conversation, now() + interval '1 minute');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'member: answers before p_after must not read again';
  END IF;

  -- The answer of the member's own Claude (20261228140000), as tenant_claude_app_reply writes it,
  -- reads too, and a message on another channel does not.
  RESET ROLE;
  INSERT INTO public.ai_conversation_messages
    (tenant_id, conversation_id, role, speaker, channel, content, metadata)
  VALUES
    (v_app, v_own, 'assistant', 'claude', 'claude', 'יש פגישה ב-10.',
      jsonb_build_object('project_label', 'זומי', 'claude_request_id', gen_random_uuid())),
    (v_app, v_own, 'assistant', 'carmen', 'app', 'לא של Claude',
      jsonb_build_object('claude_request_id', gen_random_uuid()));
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*), max(r.project_label) INTO v_rows, v_label
  FROM public.carmen_project_replies(v_app, v_own, now() - interval '1 minute') r;
  IF v_rows <> 1 OR v_label IS DISTINCT FROM 'זומי' THEN
    RAISE EXCEPTION 'member: only the own Claude answer must read, got % rows, %', v_rows, v_label;
  END IF;

  -- It holds for every organization, with nothing to set per org: a member of another one reads
  -- their own Claude's answer there, and not the first organization's.
  RESET ROLE;
  INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
  VALUES (v_outsider, v_other, 'QA own Claude, other org', '[]') RETURNING id INTO v_other_own;
  INSERT INTO public.ai_conversation_messages
    (tenant_id, conversation_id, role, speaker, channel, content, metadata)
  VALUES (v_other, v_other_own, 'assistant', 'claude', 'claude', 'אין פגישות היום.',
    jsonb_build_object('project_label', 'קלוד', 'claude_request_id', gen_random_uuid()));
  PERFORM pg_temp.qa_sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  SELECT count(*), max(r.project_label) INTO v_rows, v_label
  FROM public.carmen_project_replies(v_other, v_other_own, now() - interval '1 minute') r;
  IF v_rows <> 1 OR v_label IS DISTINCT FROM 'קלוד' THEN
    RAISE EXCEPTION 'other org: its member must read their own Claude''s answer, got % rows, %', v_rows, v_label;
  END IF;
  SELECT count(*) INTO v_rows
  FROM public.carmen_project_replies(v_other, v_own, now() - interval '1 minute');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'other org: the first organization''s answers must not read';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_member);

  -- The end-of-call save with the phone's transcript, which lacks the answer, keeps it
  -- (the old function replaced the messages and lost it).
  PERFORM public.carmen_save_voice_conversation(
    v_app, v_transcript || '[{"role":"assistant","content":"אני בודקת"}]', NULL, v_conversation);
  RESET ROLE;

  SELECT messages INTO v_messages FROM public.ai_conversations WHERE id = v_conversation;
  IF jsonb_array_length(v_messages) <> 4 OR v_messages->3->>'content' IS DISTINCT FROM v_answer THEN
    RAISE EXCEPTION 'the save must keep the project answer after the transcript, got %', v_messages;
  END IF;

  -- A transcript that already holds the answer does not get it twice.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  PERFORM public.carmen_save_voice_conversation(
    v_app, v_transcript || jsonb_build_array(jsonb_build_object('role', 'assistant', 'content', v_answer)),
    NULL, v_conversation);
  RESET ROLE;

  SELECT count(*) INTO v_rows
  FROM public.ai_conversations c, jsonb_array_elements(c.messages) m
  WHERE c.id = v_conversation AND m->>'content' = v_answer;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the answer must be stored once when the transcript has it, got %', v_rows;
  END IF;

  -- A colleague in the same organization reads nothing of another user's conversation.
  PERFORM pg_temp.qa_sign_in(v_peer);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows
  FROM public.carmen_project_replies(v_app, v_conversation, now() - interval '1 minute');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'peer: another user''s answers must not read';
  END IF;
  SELECT count(*) INTO v_rows
  FROM public.carmen_project_replies(v_app, v_own, now() - interval '1 minute');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'peer: the answers of another user''s own Claude must not read';
  END IF;
  RESET ROLE;

  -- An outsider is refused.
  PERFORM pg_temp.qa_sign_in(v_outsider);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.carmen_project_replies(v_app, v_conversation, now() - interval '1 minute');
    RAISE EXCEPTION 'outsider: reading a foreign tenant must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Anon may not call it.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM public.carmen_project_replies(v_app, v_conversation, now() - interval '1 minute');
    RAISE EXCEPTION 'anon: reading must be refused';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  RAISE NOTICE 'carmen_voice_project_replies: all checks passed';
END
$test$;

ROLLBACK;
