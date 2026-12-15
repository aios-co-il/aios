-- 20261209090000_claude_project_voice_and_notify: claude_project_reply takes p_voice and the
-- 3-argument form still reaches the same checks; claude_project_notify refuses a route with no
-- WhatsApp request from its owner and is service-role only; claude_project_owner_request picks
-- the owner's own private chat, never a newer request from another allowed phone (also one
-- whose last 9 digits match) or a group. Nothing is written, and the
-- transaction is rolled back.
BEGIN;

-- The owner's request is chosen over newer ones from another allowed phone, foreign phones whose
-- last digits match (+44, and +501 whose digits equal the owner's without the leading 0), and a group.
CREATE FUNCTION pg_temp.check_owner_request() RETURNS void LANGUAGE plpgsql AS $fn$
DECLARE
  v_tag text := substr(md5(random()::text), 1, 8);
  v_user uuid := gen_random_uuid();
  v_tenant uuid;
  v_campaigner uuid;
  v_conversation uuid;
  v_route uuid;
  v_owner_request uuid;
  v_chosen uuid;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_user, 'qa-notify-' || v_tag || '@example.invalid');
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK notify', 'qa-notify-' || v_tag)
  RETURNING id INTO v_tenant;
  INSERT INTO public.campaigners (tenant_id, full_name, phone) VALUES (v_tenant, 'QA owner', '050-111-2233')
  RETURNING id INTO v_campaigner;
  INSERT INTO public.profiles (id, email, campaigner_id)
  VALUES (v_user, 'qa-notify-' || v_tag || '@example.invalid', v_campaigner)
  ON CONFLICT (id) DO UPDATE SET campaigner_id = excluded.campaigner_id;
  INSERT INTO public.ai_conversations (tenant_id, user_id) VALUES (v_tenant, v_user)
  RETURNING id INTO v_conversation;
  INSERT INTO public.carmen_project_routes
    (tenant_id, owner_user_id, trigger_word, label, cloud_session_id, allowed_phones)
  VALUES (v_tenant, v_user, 'QA', 'QA', 'session_qa' || v_tag, ARRAY['0501112233', '0509998877'])
  RETURNING id INTO v_route;

  INSERT INTO public.carmen_project_requests
    (tenant_id, route_id, user_id, conversation_id, channel, reply_whatsapp, created_at)
  VALUES (v_tenant, v_route, v_user, v_conversation, 'whatsapp',
    jsonb_build_object('tenant_id', v_tenant, 'chat_id', '972501112233@c.us',
      'phone_number', '972501112233', 'is_group', false), now() - interval '2 hours')
  RETURNING id INTO v_owner_request;
  INSERT INTO public.carmen_project_requests
    (tenant_id, route_id, user_id, conversation_id, channel, reply_whatsapp, created_at)
  VALUES
    (v_tenant, v_route, v_user, v_conversation, 'whatsapp',
      jsonb_build_object('tenant_id', v_tenant, 'chat_id', '972509998877@c.us',
        'phone_number', '972509998877', 'is_group', false), now() - interval '1 hour'),
    (v_tenant, v_route, v_user, v_conversation, 'whatsapp',
      jsonb_build_object('tenant_id', v_tenant, 'chat_id', '447501112233@c.us',
        'phone_number', '+44 7501 112233', 'is_group', false), now() - interval '30 minutes'),
    (v_tenant, v_route, v_user, v_conversation, 'whatsapp',
      jsonb_build_object('tenant_id', v_tenant, 'chat_id', '501112233@c.us',
        'phone_number', '+501 112 233', 'is_group', false), now() - interval '20 minutes'),
    (v_tenant, v_route, v_user, v_conversation, 'whatsapp',
      jsonb_build_object('tenant_id', v_tenant, 'chat_id', '120363000000000000@g.us',
        'phone_number', '972501112233', 'is_group', true), now());

  v_chosen := public.claude_project_owner_request(v_route);
  IF v_chosen IS DISTINCT FROM v_owner_request THEN
    RAISE EXCEPTION 'claude_project_owner_request must pick the owner''s own chat, got %', v_chosen;
  END IF;
END
$fn$;

DO $test$
DECLARE
  v_missing uuid := gen_random_uuid();
  v_message text;
BEGIN
  BEGIN
    PERFORM public.claude_project_reply(v_missing, 'תשובה', '{}'::text[], true);
    RAISE EXCEPTION 'an unknown request must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%request % not found%' THEN
      RAISE EXCEPTION 'the voice form must reach the request lookup, got %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.claude_project_reply(v_missing, 'תשובה', '{}'::text[]);
    RAISE EXCEPTION 'an unknown request must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%request % not found%' THEN
      RAISE EXCEPTION 'the 3-argument form must reach the request lookup, got %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.claude_project_notify(v_missing, 'בדיקה', true);
    RAISE EXCEPTION 'a route without an owner request must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%has no WhatsApp request from its owner%' THEN
      RAISE EXCEPTION 'notify must refuse by name, got %', v_message;
    END IF;
  END;

  PERFORM pg_temp.check_owner_request();

  -- 20261209100000: voice left unsaid stays null, so a voice-note request is still spoken.
  IF position('null::boolean' in pg_get_functiondef('public.claude_project_reply(uuid, text, text[])'::regprocedure)) = 0
     OR position('coalesce(p_voice' in pg_get_functiondef('public.claude_project_reply(uuid, text, text[], boolean)'::regprocedure)) > 0 THEN
    RAISE EXCEPTION 'claude_project_reply must pass an unsaid voice through as null';
  END IF;

  IF has_function_privilege('authenticated', 'public.claude_project_notify(uuid, text, boolean)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claude_project_owner_request(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claude_project_reply(uuid, text, text[], boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'claude_project_notify and claude_project_reply must be service-role only';
  END IF;

  RAISE NOTICE 'claude_project_voice_notify: all checks passed';
END
$test$;

ROLLBACK;
