-- AIOS × Claude link move (20261224185000_claude_byo_link_move): a user moves their own saved
-- connection to another line and keeps its routine, word and phones; nobody sees or moves another
-- person's, and a refused move changes nothing. Synthetic users and orgs, rolled back.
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
  v_second uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_line uuid;
  v_second_line uuid;
  v_off_line uuid;
  v_foreign_line uuid;
  v_link uuid;
  v_member_link uuid;
  v_error text;
  v_rows integer;
  v_url constant text := 'https://api.anthropic.com/v1/claude_code/routines/trig_QA' || 'test/fire';
  v_save constant text := 'SELECT public.tenant_claude_connection_save(%L, %L, repeat(%L, 40), ''זומי'', ARRAY[%L], %L)';
  v_move constant text := 'SELECT public.tenant_claude_link_move(%L, %L, %L)';
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-byo-move-' || u || '@example.invalid' FROM unnest(ARRAY[v_admin, v_second, v_member]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-byo-mv-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-byo-mv-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_admin, 'admin'), (v_own, v_second, 'admin'), (v_own, v_member, 'member'), (v_other, v_second, 'admin');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_own, true), (v_other, true);
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_own, v_admin, '972501234567');
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_own, 'manus_wa', true) RETURNING id INTO v_line;
  -- An org holds one line without a user, so the other two belong to users.
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active, user_id)
  VALUES (v_own, 'manus_wa', true, v_admin) RETURNING id INTO v_second_line;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active, user_id)
  VALUES (v_own, 'manus_wa', false, v_second) RETURNING id INTO v_off_line;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_other, 'manus_wa', true) RETURNING id INTO v_foreign_line;

  -- An any-line connection, as saved before lines could be chosen.
  v_error := pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_url, 'a', '0501234567', NULL));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must be able to connect: %', v_error;
  END IF;
  SELECT id INTO v_link FROM public.tenant_claude_links WHERE tenant_id = v_own AND user_id = v_admin;

  -- Refused: another admin of the org, another org, a line that is off or not the org's.
  IF pg_temp.qa_error_as(v_second, format(v_move, v_own, v_link, v_line)) IS NULL
    OR pg_temp.qa_error_as(v_second, format(v_move, v_other, v_link, v_foreign_line)) IS NULL THEN
    RAISE EXCEPTION 'nobody may move another person''s connection';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_move, v_own, v_link, v_off_line)) IS NULL
    OR pg_temp.qa_error_as(v_admin, format(v_move, v_own, v_link, v_foreign_line)) IS NULL THEN
    RAISE EXCEPTION 'a connection may move only to an active line of the org';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_second);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_my_connections(v_own);
  RESET ROLE;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'nobody may see another person''s connection';
  END IF;

  -- The move keeps the link, its word and its phones.
  v_error := pg_temp.qa_error_as(v_admin, format(v_move, v_own, v_link, v_line));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'the owner must be able to move the connection: %', v_error;
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.tenant_claude_links l
    JOIN public.tenant_claude_routes r ON r.tenant_id = l.tenant_id AND r.link_id = l.id
    WHERE l.id = v_link AND l.integration_id = v_line
      AND r.active AND r.wake_word = 'זומי' AND r.allowed_phones = ARRAY['0501234567']
  ) THEN
    RAISE EXCEPTION 'the moved connection must keep its word and phones on the new line';
  END IF;
  PERFORM pg_temp.qa_sign_in(v_admin);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_my_connections(v_own)
  WHERE link_id = v_link AND integration_id = v_line AND wake_word = 'זומי';
  RESET ROLE;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the owner must see the connection on its new line';
  END IF;

  -- A new any-line connection does not overwrite the moved one's token.
  v_error := pg_temp.qa_error_as(v_admin, format(v_save, v_own, v_url, 'b', '0501234567', NULL));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'the old line must be free for a new connection: %', v_error;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_links l
    JOIN vault.decrypted_secrets u ON u.name = l.fire_url_secret
    JOIN vault.decrypted_secrets t ON t.name = l.fire_token_secret
    WHERE l.id = v_link AND u.decrypted_secret = v_url AND t.decrypted_secret = repeat('a', 40)
  ) THEN
    RAISE EXCEPTION 'the moved connection must keep its own URL and token';
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_move, v_own, v_link, NULL)) IS NULL THEN
    RAISE EXCEPTION 'a move must not replace another saved connection';
  END IF;

  -- The phone and word are taken on the target line by the second admin: the move is undone.
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_own, v_second, '972509999999');
  v_error := pg_temp.qa_error_as(v_second, format(v_save, v_own, v_url, 'c', '0509999999', v_second_line));
  UPDATE public.tenant_claude_routes r SET allowed_phones = ARRAY['972501234567']
  FROM public.tenant_claude_links l WHERE l.id = r.link_id AND l.tenant_id = v_own AND l.user_id = v_second;
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'the second admin must be able to connect: %', v_error;
  END IF;
  IF pg_temp.qa_error_as(v_admin, format(v_move, v_own, v_link, v_second_line)) IS NULL THEN
    RAISE EXCEPTION 'a phone and word must wake one Claude on a line';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_links l
    JOIN vault.decrypted_secrets t ON t.name = l.fire_token_secret
    WHERE l.id = v_link AND l.integration_id = v_line AND t.decrypted_secret = repeat('a', 40)
  ) THEN
    RAISE EXCEPTION 'a refused move must leave the connection as it was';
  END IF;

  -- A member the admin allowed moves their own, and not once the permission is taken back.
  PERFORM pg_temp.qa_error_as(v_admin, format('SELECT public.tenant_claude_member_save(%L, %L, ''0507654321'')', v_own, v_member));
  PERFORM pg_temp.qa_error_as(v_member, format(v_save, v_own, v_url, 'd', '0507654321', NULL));
  SELECT id INTO v_member_link FROM public.tenant_claude_links WHERE tenant_id = v_own AND user_id = v_member;
  v_error := pg_temp.qa_error_as(v_member, format(v_move, v_own, v_member_link, v_line));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'an allowed member must be able to move their connection: %', v_error;
  END IF;
  PERFORM pg_temp.qa_error_as(v_admin, format('SELECT public.tenant_claude_member_remove(%L, %L)', v_own, v_member));
  IF pg_temp.qa_error_as(v_member, format(v_move, v_own, v_member_link, v_second_line)) IS NULL THEN
    RAISE EXCEPTION 'a member taken off the list must not move a connection';
  END IF;

  -- Off for the org, nothing moves; signed out, neither function runs.
  UPDATE public.tenant_claude_settings SET claude_byo_enabled = false WHERE tenant_id = v_own;
  IF pg_temp.qa_error_as(v_admin, format(v_move, v_own, v_link, v_line)) IS NULL THEN
    RAISE EXCEPTION 'nothing may move while Claude is off for the org';
  END IF;
  IF has_function_privilege('anon', 'public.tenant_claude_link_move(uuid, uuid, uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.tenant_claude_my_connections(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'a signed-out caller must not reach the connections';
  END IF;
END;
$test$;

ROLLBACK;
