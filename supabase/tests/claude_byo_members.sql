-- AIOS × Claude members (20261224182000_claude_byo_members): only an org admin lets a member
-- connect and sets their phone; two members on one line with one wake word each reach their own
-- Claude, and neither answers the other's messages; off the list or out of the org, a member's
-- Claude stops. Synthetic users and orgs, rolled back.
BEGIN;

CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- Runs the statement as the user and returns its error, or null when it passed.
CREATE FUNCTION pg_temp.qa_error_as(p_user uuid, p_sql text)
RETURNS text
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_error text;
BEGIN
  PERFORM pg_temp.qa_sign_in(p_user);
  SET LOCAL ROLE authenticated;
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    v_error := SQLERRM;
  END;
  RESET ROLE;
  RETURN v_error;
END;
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_admin uuid := gen_random_uuid();
  v_dani uuid := gen_random_uuid();
  v_raya uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_guest uuid := gen_random_uuid();
  v_line uuid;
  v_dani_route uuid;
  v_raya_route uuid;
  v_request uuid;
  v_error text;
  v_rows integer;
  v_guests integer;
  v_url constant text := 'https://api.anthropic.com/v1/claude_code/routines/trig_QA' || 'test/fire';
  v_save constant text := 'SELECT public.tenant_claude_member_save(%L, %L, %L)';
  v_connect constant text := 'SELECT public.tenant_claude_link_save(%L, %L, repeat(''t'', 40), %L)';
  v_both constant text := 'SELECT public.tenant_claude_connection_save(%L, %L, repeat(''n'', 40), %L, ARRAY[%L], %L)';
  v_secret_url text;
  v_wake constant text := 'SELECT public.tenant_claude_route_save(%L, ''זומי'', ARRAY[%L], %L)';
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-byo-members-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_admin, v_dani, v_raya, v_guest, v_stranger]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-byo-m-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-byo-m-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_admin, 'admin'),
    (v_own, v_dani, 'member'),
    (v_own, v_raya, 'member'),
    (v_own, v_guest, 'member'),
    (v_other, v_stranger, 'member');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_own, true), (v_other, true);
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_own, 'manus_wa', true) RETURNING id INTO v_line;

  -- A member cannot let themselves in, and an admin cannot reach another org or a non-member.
  IF pg_temp.qa_error_as(v_dani, format(v_save, v_own, v_dani, '0501234567')) IS NULL THEN
    RAISE EXCEPTION 'a member must not grant themselves';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_save, v_other, v_stranger, '0501234567')) IS NULL THEN
    RAISE EXCEPTION 'an admin must not grant in another org';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_stranger, '0501234567')) IS NULL THEN
    RAISE EXCEPTION 'only a member of the org may be granted';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_dani, '12')) IS NULL THEN
    RAISE EXCEPTION 'a phone that is not valid must be refused';
  END IF;

  -- The admin grants two members; the same phone written another way is refused.
  IF pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_dani, '050-123-4567')) IS NOT NULL
    OR pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_raya, '0507654321')) IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must be able to grant members of the org';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_raya, '+972 50 123 4567')) IS NULL THEN
    RAISE EXCEPTION 'one phone must belong to one member';
  END IF;

  -- A member reads only their own row and writes none.
  PERFORM pg_temp.qa_sign_in(v_dani);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_members;
  RESET ROLE;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'a member must read only their own row, saw %', v_rows;
  END IF;
  IF pg_temp.qa_error_as(v_dani, 'UPDATE public.tenant_claude_members SET phone = ''972507654321''') IS NULL THEN
    RAISE EXCEPTION 'a member must not write the list';
  END IF;

  -- An admin connects without the list, and the list shows only the members who are not admins.
  IF pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_admin, '0502222222')) IS NULL THEN
    RAISE EXCEPTION 'an admin must not be put on the list';
  END IF;
  IF pg_temp.qa_error_as(v_dani, format('SELECT * FROM public.tenant_claude_member_list(%L)', v_own)) IS NULL THEN
    RAISE EXCEPTION 'a member must not see the list';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  SELECT count(*), count(*) FILTER (WHERE user_id = v_guest AND phone IS NULL)
  INTO v_rows, v_guests
  FROM public.tenant_claude_member_list(v_own);
  RESET ROLE;
  IF v_rows <> 3 OR v_guests <> 1 THEN
    RAISE EXCEPTION 'the list must hold the three members who are not admins, saw %', v_rows;
  END IF;

  -- A member who is not on the list cannot connect, nor can one on it act in another org.
  IF pg_temp.qa_error_as(v_guest, format(v_connect, v_own, v_url, v_line)) IS NULL
    OR pg_temp.qa_error_as(v_guest, format(v_wake, v_own, '0503333333', v_line)) IS NULL THEN
    RAISE EXCEPTION 'a member who is not on the list must not connect';
  END IF;
  IF pg_temp.qa_error_as(v_dani, format(v_connect, v_other, v_url, NULL)) IS NULL THEN
    RAISE EXCEPTION 'a member must not connect in an org they are not in';
  END IF;

  -- Two members connect to one line with one word. Dani asks for Raya's phone and gets their own.
  FOREACH v_error IN ARRAY ARRAY[
    pg_temp.qa_error_as(v_dani, format(v_connect, v_own, v_url, v_line)),
    pg_temp.qa_error_as(v_dani, format(v_wake, v_own, '0507654321', v_line)),
    pg_temp.qa_error_as(v_raya, format(v_connect, v_own, v_url, v_line)),
    pg_temp.qa_error_as(v_raya, format(v_wake, v_own, '0507654321', v_line))
  ] LOOP
    IF v_error IS NOT NULL THEN
      RAISE EXCEPTION 'a member on the list must be able to connect: %', v_error;
    END IF;
  END LOOP;
  SELECT r.id INTO v_dani_route
  FROM public.tenant_claude_routes r JOIN public.tenant_claude_links l ON l.id = r.link_id
  WHERE l.tenant_id = v_own AND l.user_id = v_dani AND r.active AND r.allowed_phones = ARRAY['972501234567'];
  SELECT r.id INTO v_raya_route
  FROM public.tenant_claude_routes r JOIN public.tenant_claude_links l ON l.id = r.link_id
  WHERE l.tenant_id = v_own AND l.user_id = v_raya AND r.active AND r.allowed_phones = ARRAY['972507654321'];
  IF v_dani_route IS NULL OR v_raya_route IS NULL THEN
    RAISE EXCEPTION 'each member''s route must take the phone the admin set';
  END IF;

  -- Raya's message is answered by Raya's Claude only.
  INSERT INTO public.tenant_claude_requests (tenant_id, route_id, integration_id, chat_phone, reply_key_hash)
  VALUES (v_own, v_raya_route, v_line, '972507654321', encode(sha256(convert_to('qa-key', 'UTF8')), 'hex'))
  RETURNING id INTO v_request;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_own, v_dani, v_request, 'qa-key');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'one member''s Claude must not answer another member''s message';
  END IF;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_own, v_raya, v_request, 'qa-key');
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the member''s own Claude must answer';
  END IF;

  -- An admin's route on the line holds a phone and word: a member cannot be moved onto them, and
  -- nothing of the refused change stays.
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES
    (v_own, v_admin, '972508888888'), (v_own, v_raya, '972507654321');
  IF pg_temp.qa_error_as(v_admin, format(v_both, v_own, v_url, 'זומי', '0508888888', v_line)) IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must be able to connect in one save';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_dani, '0508888888')) IS NULL THEN
    RAISE EXCEPTION 'a member''s phone must not clash with an admin''s route';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_members WHERE tenant_id = v_own AND user_id = v_dani AND phone = '972501234567'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_routes WHERE id = v_dani_route AND allowed_phones = ARRAY['972501234567']
  ) THEN
    RAISE EXCEPTION 'a refused phone must leave the member as they were';
  END IF;

  -- A refused route leaves the earlier routine: Raya's phone does not open on the admin's Claude.
  IF pg_temp.qa_error_as(v_admin,
    format(v_both, v_own, replace(v_url, 'trig_QA', 'trig_NEW'), 'זומי', '0507654321', v_line)) IS NULL THEN
    RAISE EXCEPTION 'an admin must not open another member''s phone';
  END IF;
  SELECT s.decrypted_secret INTO v_secret_url
  FROM public.tenant_claude_links l JOIN vault.decrypted_secrets s ON s.name = l.fire_url_secret
  WHERE l.tenant_id = v_own AND l.user_id = v_admin;
  IF v_secret_url IS DISTINCT FROM v_url THEN
    RAISE EXCEPTION 'a refused route must leave the earlier routine';
  END IF;
  IF pg_temp.qa_error_as(v_guest, format(v_both, v_own, v_url, 'אחר', '0503333333', v_line)) IS NULL THEN
    RAISE EXCEPTION 'a member who is not on the list must not connect in one save';
  END IF;

  -- A new phone reaches the member's route; taking the permission back stops only that member.
  PERFORM pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_dani, '0509999999'));
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_routes WHERE id = v_dani_route AND allowed_phones = ARRAY['972509999999']
  ) THEN
    RAISE EXCEPTION 'the route must follow the phone the admin set';
  END IF;
  INSERT INTO public.tenant_claude_requests (tenant_id, route_id, integration_id, chat_phone, reply_key_hash)
  VALUES (v_own, v_dani_route, v_line, '972509999999', encode(sha256(convert_to('qa-key', 'UTF8')), 'hex'))
  RETURNING id INTO v_request;
  IF pg_temp.qa_error_as(v_dani, format('SELECT public.tenant_claude_member_remove(%L, %L)', v_own, v_raya)) IS NULL THEN
    RAISE EXCEPTION 'a member must not remove another member';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format('SELECT public.tenant_claude_member_remove(%L, %L)', v_own, v_dani)) IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must be able to take the permission back';
  END IF;
  -- A separate statement, so it sees what the removal wrote.
  IF EXISTS (SELECT 1 FROM public.tenant_claude_routes WHERE id = v_dani_route AND active)
    OR NOT EXISTS (SELECT 1 FROM public.tenant_claude_links WHERE user_id = v_dani AND status = 'disabled')
    OR NOT EXISTS (SELECT 1 FROM public.tenant_claude_routes WHERE id = v_raya_route AND active) THEN
    RAISE EXCEPTION 'taking the permission back must stop that member''s Claude and no other';
  END IF;
  IF pg_temp.qa_error_as(v_dani, format(v_wake, v_own, '0509999999', v_line)) IS NULL THEN
    RAISE EXCEPTION 'a member taken off the list must not switch their Claude back on';
  END IF;

  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_own, v_dani, v_request, 'qa-key');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'a member taken off the list must not answer a message still open';
  END IF;

  -- A member who became an admin leaves the list without losing their Claude.
  UPDATE public.tenant_users SET role = 'admin' WHERE tenant_id = v_own AND user_id = v_raya;
  PERFORM pg_temp.qa_error_as(v_admin, format('SELECT public.tenant_claude_member_remove(%L, %L)', v_own, v_raya));
  IF NOT EXISTS (SELECT 1 FROM public.tenant_claude_routes WHERE id = v_raya_route AND active) THEN
    RAISE EXCEPTION 'an admin''s Claude must not depend on the list';
  END IF;
  UPDATE public.tenant_users SET role = 'member' WHERE tenant_id = v_own AND user_id = v_raya;
  PERFORM pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_raya, '0507654321'));

  -- Leaving the org stops the member's Claude too.
  DELETE FROM public.tenant_users WHERE tenant_id = v_own AND user_id = v_raya;
  IF EXISTS (SELECT 1 FROM public.tenant_claude_routes WHERE id = v_raya_route AND active) THEN
    RAISE EXCEPTION 'leaving the org must stop the member''s Claude';
  END IF;
END;
$test$;

ROLLBACK;
