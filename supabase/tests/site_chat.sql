-- Lilo's site chat (20261221140000_site_chat): visitors and members cannot read the conversations
-- or call the claim functions; the turn claim records a turn and enforces the per-conversation,
-- per-IP and per-org-day limits, another org's conversation id opens a new conversation, and old
-- conversations are deleted; the lead claim allows one lead per conversation, per phone and a few
-- per IP, and stops alerts past the org's daily cap.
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
  v_old uuid;
  v_s1 uuid;
  v_s2 uuid;
  v_s3 uuid;
BEGIN
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK site', 'qa-sc-site-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-sc-other-' || v_tag) RETURNING id INTO v_other;

  -- No access for visitors or members.
  IF has_table_privilege('anon', 'public.site_chat_messages', 'SELECT')
     OR has_table_privilege('authenticated', 'public.site_chat_sessions', 'SELECT')
     OR has_function_privilege('anon',
       'public.site_chat_claim_turn(uuid, uuid, text, text, text, integer, integer, integer, integer)', 'EXECUTE')
     OR has_function_privilege('authenticated',
       'public.site_chat_claim_turn(uuid, uuid, text, text, text, integer, integer, integer, integer)', 'EXECUTE')
     OR has_function_privilege('anon',
       'public.site_chat_claim_lead(uuid, uuid, text, integer, integer, integer)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'site chat must be service-only';
  END IF;

  -- The first turn opens a conversation; the second stays in it.
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-a', '/', 'שלום', 2, 10, 100, 90);
  IF v_result->>'status' <> 'ok' THEN
    RAISE EXCEPTION 'first turn: %', v_result;
  END IF;
  v_session := (v_result->>'session_id')::uuid;
  v_result := public.site_chat_claim_turn(v_org, v_session, 'ip-a', '/', 'מה זה?', 2, 10, 100, 90);
  IF v_result->>'session_id' <> v_session::text THEN
    RAISE EXCEPTION 'second turn left the conversation: %', v_result;
  END IF;

  -- The conversation's limit refuses a third visitor message and records nothing.
  v_result := public.site_chat_claim_turn(v_org, v_session, 'ip-a', '/', 'עוד', 2, 10, 100, 90);
  IF v_result->>'status' <> 'session_limit'
     OR (SELECT count(*) FROM public.site_chat_messages WHERE session_id = v_session) <> 2 THEN
    RAISE EXCEPTION 'session limit: %', v_result;
  END IF;

  -- The IP limit counts across conversations; another IP is not affected.
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-a', '/', 'חדש', 5, 2, 100, 90);
  IF v_result->>'status' <> 'ip_limit' THEN
    RAISE EXCEPTION 'ip limit: %', v_result;
  END IF;
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-b', '/', 'חדש', 5, 2, 100, 90);
  IF v_result->>'status' <> 'ok' THEN
    RAISE EXCEPTION 'other ip: %', v_result;
  END IF;

  -- The org's daily limit stops everyone in the org, and only that org.
  v_result := public.site_chat_claim_turn(v_org, NULL, 'ip-c', '/', 'חדש', 5, 10, 3, 90);
  IF v_result->>'status' <> 'daily_limit' THEN
    RAISE EXCEPTION 'daily limit: %', v_result;
  END IF;
  v_result := public.site_chat_claim_turn(v_other, NULL, 'ip-c', '/', 'חדש', 5, 10, 3, 90);
  IF v_result->>'status' <> 'ok' THEN
    RAISE EXCEPTION 'other org daily: %', v_result;
  END IF;
  v_other_session := (v_result->>'session_id')::uuid;

  -- Another org's conversation id never joins that conversation.
  v_result := public.site_chat_claim_turn(v_org, v_other_session, 'ip-d', '/', 'x', 5, 10, 100, 90);
  IF v_result->>'status' <> 'ok'
     OR (v_result->>'session_id')::uuid = v_other_session THEN
    RAISE EXCEPTION 'joined another org''s conversation: %', v_result;
  END IF;
  IF (SELECT count(*) FROM public.site_chat_messages WHERE session_id = v_other_session) <> 1 THEN
    RAISE EXCEPTION 'another org''s conversation was written to';
  END IF;

  -- Opening a conversation deletes the org's conversations past retention, not newer ones.
  INSERT INTO public.site_chat_sessions (tenant_id, ip_hash, created_at)
  VALUES (v_other, 'ip-old', now() - interval '100 days') RETURNING id INTO v_old;
  PERFORM public.site_chat_claim_turn(v_other, NULL, 'ip-e', '/', 'x', 5, 10, 100, 90);
  IF EXISTS (SELECT 1 FROM public.site_chat_sessions WHERE id = v_old)
     OR NOT EXISTS (SELECT 1 FROM public.site_chat_sessions WHERE id = v_other_session) THEN
    RAISE EXCEPTION 'retention deleted the wrong conversations';
  END IF;

  -- Lead claims: one per conversation, one per phone, two per IP here, alerts up to one a day.
  INSERT INTO public.site_chat_sessions (tenant_id, ip_hash) VALUES (v_other, 'ip-l') RETURNING id INTO v_s1;
  INSERT INTO public.site_chat_sessions (tenant_id, ip_hash) VALUES (v_other, 'ip-l') RETURNING id INTO v_s2;
  INSERT INTO public.site_chat_sessions (tenant_id, ip_hash) VALUES (v_other, 'ip-l') RETURNING id INTO v_s3;
  v_result := public.site_chat_claim_lead(v_other, v_s1, '0501111111', 2, 30, 1);
  IF v_result <> '{"status": "ok", "alert": true}'::jsonb THEN
    RAISE EXCEPTION 'first lead: %', v_result;
  END IF;
  v_result := public.site_chat_claim_lead(v_other, v_s1, '0502222222', 2, 30, 1);
  IF v_result->>'status' <> 'already' THEN
    RAISE EXCEPTION 'second lead in a conversation: %', v_result;
  END IF;
  v_result := public.site_chat_claim_lead(v_other, v_s2, '0501111111', 2, 30, 1);
  IF v_result->>'status' <> 'duplicate' THEN
    RAISE EXCEPTION 'repeat phone: %', v_result;
  END IF;
  v_result := public.site_chat_claim_lead(v_other, v_s3, '0503333333', 2, 30, 1);
  IF v_result <> '{"status": "ok", "alert": false}'::jsonb THEN
    RAISE EXCEPTION 'second lead past the alert cap: %', v_result;
  END IF;
  INSERT INTO public.site_chat_sessions (tenant_id, ip_hash) VALUES (v_other, 'ip-l') RETURNING id INTO v_s3;
  v_result := public.site_chat_claim_lead(v_other, v_s3, '0504444444', 2, 30, 1);
  IF v_result->>'status' <> 'ip_limit' THEN
    RAISE EXCEPTION 'ip lead limit: %', v_result;
  END IF;

  -- A phone that made a lead in another org is not a duplicate here.
  INSERT INTO public.site_chat_sessions (tenant_id, ip_hash) VALUES (v_org, 'ip-z') RETURNING id INTO v_s1;
  v_result := public.site_chat_claim_lead(v_org, v_s1, '0501111111', 2, 30, 5);
  IF v_result->>'status' <> 'ok' THEN
    RAISE EXCEPTION 'cross-org duplicate: %', v_result;
  END IF;
END
$test$;

ROLLBACK;
