-- Lilo's site chat (20261221140000_site_chat): visitors and members cannot read the conversations
-- or call the claim function; the claim records a turn and enforces the per-conversation, per-IP
-- and per-org-day limits; another org's conversation id opens a new conversation.
-- Synthetic tenants inside one transaction that is rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_org uuid;
  v_other uuid;
  v_result jsonb;
  v_session uuid;
  v_other_session uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK site', 'qa-sc-site-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-sc-other-' || v_tag) RETURNING id INTO v_other;

  -- No access for visitors or members.
  IF has_table_privilege('anon', 'public.site_chat_messages', 'SELECT')
     OR has_table_privilege('authenticated', 'public.site_chat_sessions', 'SELECT')
     OR has_function_privilege('anon',
       'public.site_chat_claim_turn(uuid, uuid, text, text, text, integer, integer, integer)', 'EXECUTE')
     OR has_function_privilege('authenticated',
       'public.site_chat_claim_turn(uuid, uuid, text, text, text, integer, integer, integer)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'site chat must be service-only';
  END IF;

  -- The first turn opens a conversation; the second stays in it.
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-a', '/', 'שלום', 2, 10, 100);
  IF v_result->>'status' <> 'ok' THEN
    RAISE EXCEPTION 'first turn: %', v_result;
  END IF;
  v_session := (v_result->>'session_id')::uuid;
  v_result := public.site_chat_claim_turn(v_org, v_session, 'ip-a', '/', 'מה זה?', 2, 10, 100);
  IF v_result->>'session_id' <> v_session::text THEN
    RAISE EXCEPTION 'second turn left the conversation: %', v_result;
  END IF;

  -- The conversation's limit refuses a third visitor message and records nothing.
  v_result := public.site_chat_claim_turn(v_org, v_session, 'ip-a', '/', 'עוד', 2, 10, 100);
  IF v_result->>'status' <> 'session_limit'
     OR (SELECT count(*) FROM public.site_chat_messages WHERE session_id = v_session) <> 2 THEN
    RAISE EXCEPTION 'session limit: %', v_result;
  END IF;

  -- The IP limit counts across conversations; another IP is not affected.
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-a', '/', 'חדש', 5, 2, 100);
  IF v_result->>'status' <> 'ip_limit' THEN
    RAISE EXCEPTION 'ip limit: %', v_result;
  END IF;
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-b', '/', 'חדש', 5, 2, 100);
  IF v_result->>'status' <> 'ok' THEN
    RAISE EXCEPTION 'other ip: %', v_result;
  END IF;

  -- The org's daily limit stops everyone in the org, and only that org.
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-c', '/', 'חדש', 5, 10, 3);
  IF v_result->>'status' <> 'daily_limit' THEN
    RAISE EXCEPTION 'daily limit: %', v_result;
  END IF;
  v_result := public.site_chat_claim_turn(v_other, NULL, 'ip-c', '/', 'חדש', 5, 10, 3);
  IF v_result->>'status' <> 'ok' THEN
    RAISE EXCEPTION 'other org daily: %', v_result;
  END IF;
  v_other_session := (v_result->>'session_id')::uuid;

  -- Another org's conversation id never joins that conversation.
  v_result := public.site_chat_claim_turn(v_org, v_other_session, 'ip-d', '/', 'x', 5, 10, 100);
  IF v_result->>'status' <> 'ok'
     OR (v_result->>'session_id')::uuid = v_other_session THEN
    RAISE EXCEPTION 'joined another org''s conversation: %', v_result;
  END IF;
  IF (SELECT count(*) FROM public.site_chat_messages WHERE session_id = v_other_session) <> 1 THEN
    RAISE EXCEPTION 'another org''s conversation was written to';
  END IF;
END
$test$;

ROLLBACK;
