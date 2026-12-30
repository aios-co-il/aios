-- AIOS × Claude in the app chat (20261225000000_claude_byo_app_chat): only the user who connected a
-- Claude wakes it from the app, whatever character another member of the org has picked. Synthetic
-- users and org, rolled back.
BEGIN;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_colleague uuid := gen_random_uuid();
  v_org uuid;
  v_owner_chat uuid;
  v_colleague_chat uuid;
  v_rows integer;
  v_error text;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-byo-app-' || u || '@example.invalid' FROM unnest(ARRAY[v_owner, v_colleague]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK app chat', 'qa-byo-app-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_org, v_owner, 'admin'), (v_org, v_colleague, 'admin');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_org, true);
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_org, v_owner, '972501234567');
  INSERT INTO public.carmen_persona_choices (tenant_id, user_id, persona_key)
  VALUES (v_org, v_owner, 'zumi'), (v_org, v_colleague, 'zumi');
  INSERT INTO public.ai_conversations (tenant_id, user_id, title)
  VALUES (v_org, v_owner, 'QA') RETURNING id INTO v_owner_chat;
  INSERT INTO public.ai_conversations (tenant_id, user_id, title)
  VALUES (v_org, v_colleague, 'QA') RETURNING id INTO v_colleague_chat;

  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  PERFORM public.tenant_claude_connection_save(
    v_org, 'https://api.anthropic.com/v1/claude_code/routines/trig_QA' || 'test/fire',
    repeat('a', 40), 'זומי', ARRAY['0501234567'], NULL);
  PERFORM set_config('request.jwt.claims', '', true);

  -- A colleague, an org admin with the same character, wakes nothing.
  SELECT count(*) INTO v_rows
  FROM public.tenant_claude_app_fire(v_org, v_colleague, v_colleague_chat, 'שלום');
  IF v_rows <> 0 OR EXISTS (SELECT 1 FROM public.tenant_claude_requests WHERE tenant_id = v_org) THEN
    RAISE EXCEPTION 'a colleague must not wake another user''s Claude from the app';
  END IF;

  -- Nor does the owner's Claude take a message from a colleague's chat.
  BEGIN
    PERFORM public.tenant_claude_app_fire(v_org, v_owner, v_colleague_chat, 'שלום');
  EXCEPTION WHEN OTHERS THEN
    v_error := SQLERRM;
  END;
  IF v_error IS NULL OR v_error NOT LIKE '%is not the member''s%' THEN
    RAISE EXCEPTION 'a colleague''s chat must be refused, got: %', v_error;
  END IF;

  -- The owner wakes their own.
  SELECT count(*) INTO v_rows
  FROM public.tenant_claude_app_fire(v_org, v_owner, v_owner_chat, 'שלום');
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the owner must wake their own Claude from the app';
  END IF;

  -- No signed-in user calls the function directly and names someone else.
  IF has_function_privilege('authenticated', 'public.tenant_claude_app_fire(uuid, uuid, uuid, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'only the service role may fire a Claude from the app';
  END IF;
END;
$test$;

ROLLBACK;
