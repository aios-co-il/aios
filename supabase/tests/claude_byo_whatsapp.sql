-- AIOS × Claude stage 1 (20261219190000_claude_byo_whatsapp): only an org admin saves a routine
-- and a route, the fire uses only the route's own org line, and a reply needs the request's own
-- key and org, at most 5 times. Synthetic users and orgs inside one transaction that is rolled
-- back; the fire's pg_net request is rolled back with it, so nothing leaves the database.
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
  v_admin uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_own_line uuid;
  v_other_line uuid;
  v_second_line uuid;
  v_second_admin uuid := gen_random_uuid();
  v_second_link uuid;
  v_second_route uuid;
  v_link uuid;
  v_route uuid;
  v_request uuid;
  v_key text;
  v_rows integer;
  v_failed boolean;
  v_url constant text := 'https://api.anthropic.com/v1/claude_code/routines/trig_QA' || 'test/fire';
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-claude-wa-' || u || '@example.invalid' FROM unnest(ARRAY[v_admin, v_member, v_second_admin]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-byo-wa-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-byo-wa-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_admin, 'admin'),
    (v_own, v_second_admin, 'admin'),
    (v_own, v_member, 'member');
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES
    (v_own, v_admin, '972501234567'), (v_own, v_second_admin, '972509999999');
  -- Two lines of one org: org-level rows are unique per type, so the second belongs to a user.
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_own, 'manus_wa', true) RETURNING id INTO v_own_line;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, user_id, is_active)
  VALUES (v_own, 'manus_wa', v_admin, true) RETURNING id INTO v_second_line;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_other, 'manus_wa', true) RETURNING id INTO v_other_line;

  -- With the switch off, even an admin cannot save a routine.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_link_save(v_own, v_url, repeat('t', 40));
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%not switched on%';
  END;
  RESET ROLE;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'a routine must not be saved while claude_byo_enabled is off';
  END IF;

  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_own, true);

  -- A member who is not an admin cannot save a routine.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_link_save(v_own, v_url, repeat('t', 40));
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%only an org admin%';
  END;
  RESET ROLE;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'a member must not save a routine';
  END IF;

  -- An admin cannot save a URL that is not a routine fire URL, nor act for another org.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_link_save(v_own, 'https://evil.example/fire', repeat('t', 40));
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%not a Claude routine fire URL%';
  END;
  IF NOT v_failed THEN
    RESET ROLE;
    RAISE EXCEPTION 'a URL outside api.anthropic.com routines must be refused';
  END IF;
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_link_save(v_other, v_url, repeat('t', 40));
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%only an org admin%';
  END;
  IF NOT v_failed THEN
    RESET ROLE;
    RAISE EXCEPTION 'an admin must not save a routine for another org';
  END IF;

  -- The admin saves the routine (Vault) and the route; phones keep digits only.
  v_link := public.tenant_claude_link_save(v_own, v_url, repeat('t', 40));
  v_route := public.tenant_claude_route_save(v_own, 'קלוד', ARRAY['+972-50-123-4567', 'x']);
  RESET ROLE;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_routes
    WHERE id = v_route AND link_id = v_link AND allowed_phones = ARRAY['972501234567']
  ) THEN
    RAISE EXCEPTION 'the route must point at the admin''s link with digit-only phones';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets s
    JOIN public.tenant_claude_links l ON l.fire_token_secret = s.name
    WHERE l.id = v_link AND s.decrypted_secret = repeat('t', 40)
  ) THEN
    RAISE EXCEPTION 'the token must be in Vault under the link''s secret name';
  END IF;

  -- Signed-in users cannot fire or reply.
  IF has_function_privilege('authenticated', 'public.tenant_claude_whatsapp_fire(uuid, uuid, text, text, text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.tenant_claude_request_reply(uuid, uuid, uuid, text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.tenant_claude_link_save(uuid, text, text, uuid, uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.tenant_claude_route_save(uuid, text, text[], uuid, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'only the service role may fire or reply; anon may not save';
  END IF;

  -- A fire on another org's line is refused before any request.
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_whatsapp_fire(v_route, v_other_line, '972501234567', 'שלום');
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%not an org line%';
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'a fire must use only the route''s own org line';
  END IF;

  -- A fire on the org's own line opens a request and logs the fire; the key is not stored.
  v_request := public.tenant_claude_whatsapp_fire(v_route, v_own_line, '+972 50-123-4567', 'שלום', 'Dana');
  SELECT substring(convert_from(q.body, 'UTF8') FROM 'reply_key \\"([0-9a-f]{36})\\"') INTO v_key
  FROM net.http_request_queue q ORDER BY q.id DESC LIMIT 1;
  IF v_key IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_requests r
    WHERE r.id = v_request AND r.chat_phone = '972501234567' AND r.fire_log_id IS NOT NULL
      AND r.reply_key_hash <> v_key
  ) THEN
    RAISE EXCEPTION 'the fire must open a request with the chat and log, and send the key';
  END IF;

  -- A reply needs the same org and the right key.
  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_other, v_admin, v_request, v_key);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'another org must not reply to the request';
  END IF;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_own, v_admin, v_request, 'wrong');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'a wrong key must not reply';
  END IF;
  SELECT count(*) INTO v_rows
  FROM public.tenant_claude_request_reply(v_own, v_admin, v_request, v_key)
  WHERE integration_id = v_own_line AND chat_phone = '972501234567';
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the right key must answer the request''s own line and chat';
  END IF;

  -- At most 5 replies per request.
  PERFORM public.tenant_claude_request_reply(v_own, v_admin, v_request, v_key) FROM generate_series(1, 4);
  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_own, v_admin, v_request, v_key);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'a sixth reply must be refused';
  END IF;

  -- A member does not read the org's requests; the admin does.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_requests;
  RESET ROLE;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'member: must not read requests, saw %', v_rows;
  END IF;
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_requests;
  RESET ROLE;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'admin: must read their org''s request, saw %', v_rows;
  END IF;

  -- The same admin connects another routine to the second line; the first connection stays.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  v_second_link := public.tenant_claude_link_save(v_own, v_url, repeat('s', 40), v_second_line);
  v_second_route := public.tenant_claude_route_save(v_own, 'כרמן', ARRAY['972501234567'], v_second_line);
  RESET ROLE;
  IF v_second_link = v_link OR v_second_route = v_route OR NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets s
    JOIN public.tenant_claude_links l ON l.fire_token_secret = s.name
    WHERE l.id = v_link AND s.decrypted_secret = repeat('t', 40)
  ) OR NOT EXISTS (SELECT 1 FROM public.tenant_claude_routes WHERE id = v_route AND active) THEN
    RAISE EXCEPTION 'a second line must get its own link and keep the first one''s token and route';
  END IF;

  -- A routine connected to one line does not fire on another.
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_whatsapp_fire(v_second_route, v_own_line, '972501234567', 'שלום');
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%connected to another line%';
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'a routine must fire only on its own line';
  END IF;
  PERFORM public.tenant_claude_whatsapp_fire(v_second_route, v_second_line, '972501234567', 'שלום');

  -- Another org's line cannot be connected.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_link_save(v_own, v_url, repeat('s', 40), v_other_line);
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%not an active WhatsApp line%';
  END;
  RESET ROLE;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'another org''s line must be refused';
  END IF;

  -- A second admin may use the same word on the same line for their own phone, but not for a
  -- phone that already wakes the first admin's routine; the first admin's route is untouched.
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972509999999'] WHERE id = v_second_route;
  PERFORM pg_temp.qa_sign_in(v_second_admin);
  SET LOCAL ROLE authenticated;
  PERFORM public.tenant_claude_link_save(v_own, v_url, repeat('u', 40), v_second_line);
  v_failed := false;
  BEGIN
    PERFORM public.tenant_claude_route_save(v_own, 'כרמן', ARRAY['0509999999'], v_second_line);
  EXCEPTION WHEN raise_exception THEN
    v_failed := SQLERRM LIKE '%already wake another Claude%';
  END;
  IF NOT v_failed THEN
    RESET ROLE;
    RAISE EXCEPTION 'one phone and word must not wake two routines on a line';
  END IF;
  RESET ROLE;
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972501234567'] WHERE id = v_second_route;
  SET LOCAL ROLE authenticated;
  PERFORM public.tenant_claude_route_save(v_own, 'כרמן', ARRAY['972509999999'], v_second_line);
  RESET ROLE;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_routes
    WHERE id = v_second_route AND link_id = v_second_link AND allowed_phones = ARRAY['972501234567']
  ) THEN
    RAISE EXCEPTION 'an admin must not take over another admin''s route';
  END IF;

  -- Connecting a word to one line ends the caller's any-line connection with that word, and a new
  -- word replaces the line's earlier one.
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  PERFORM public.tenant_claude_route_save(v_own, 'קלוד', ARRAY['972501234567'], v_second_line);
  RESET ROLE;
  IF EXISTS (SELECT 1 FROM public.tenant_claude_routes WHERE id = v_route AND active)
    OR (SELECT count(*) FROM public.tenant_claude_routes WHERE link_id = v_second_link) <> 1 THEN
    RAISE EXCEPTION 'the line''s connection must replace the any-line one and keep one route';
  END IF;
END;
$test$;

ROLLBACK;
