-- AIOS × Claude (20261229111000_claude_byo_save_for_member): a super admin saves a connection for a
-- current member of any org who may connect Claude, and that member's Claude answers. Nobody else
-- can save for another user, and a save without p_for_user_id works for the caller as before.
-- Synthetic users and orgs, rolled back.
BEGIN;

-- Runs the statement as the user and returns its error, or null when it passed.
CREATE FUNCTION pg_temp.qa_error_as(p_user uuid, p_sql text)
RETURNS text
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_error text;
BEGIN
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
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
  v_super uuid := gen_random_uuid();
  v_owner uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_listed uuid := gen_random_uuid();
  v_guest uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_org uuid;
  v_other uuid;
  v_line uuid;
  v_route uuid;
  v_request uuid;
  v_rows integer;
  v_url constant text := 'https://api.anthropic.com/v1/claude_code/routines/trig_QA' || 'test/fire';
  v_both constant text := 'SELECT public.tenant_claude_connection_save(%L, %L, repeat(''t'', 40), %L, ARRAY[%L], %L, %L)';
  v_keep constant text :=
    'SELECT public.tenant_claude_connection_save(%L, %L, repeat(''t'', 40), ''קלוד'', p_integration_id => %L, p_for_user_id => %L)';
  v_refused text;
  v_phones text[];
  v_case record;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-byo-for-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_super, v_owner, v_admin, v_listed, v_guest, v_stranger]) AS u;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_super, 'super_admin');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK org', 'qa-byo-f-org-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-byo-f-other-' || v_tag) RETURNING id INTO v_other;
  -- The super admin belongs to neither org.
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_org, v_owner, 'admin'),
    (v_org, v_admin, 'admin'),
    (v_org, v_listed, 'member'),
    (v_org, v_guest, 'member'),
    (v_other, v_stranger, 'admin');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_org, true), (v_other, true);
  INSERT INTO public.tenant_claude_members (tenant_id, user_id, phone) VALUES (v_org, v_listed, '972501111111');
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, is_active)
  VALUES (v_org, 'manus_wa', true) RETURNING id INTO v_line;

  -- Everyone who must be refused, by each of the three functions.
  FOR v_case IN
    SELECT * FROM (VALUES
      ('an org admin for another admin', v_admin, v_owner),
      ('an org admin for a member on the list', v_admin, v_listed),
      ('a member on the list for an admin', v_listed, v_owner),
      ('a member who may not connect, for themselves', v_guest, v_guest),
      ('an admin of another org for a member here', v_stranger, v_owner),
      ('a super admin for a user of another org', v_super, v_stranger),
      ('a super admin for a member who may not connect', v_super, v_guest),
      ('a super admin for a user who does not exist', v_super, gen_random_uuid()),
      ('a super admin for themselves in an org they are not in', v_super, NULL::uuid)
    ) AS c(what, caller, target)
  LOOP
    FOREACH v_refused IN ARRAY ARRAY[
      format(v_both, v_org, v_url, 'קלוד', '0502222222', v_line, v_case.target),
      format('SELECT public.tenant_claude_link_save(%L, %L, repeat(''t'', 40), %L, %L)', v_org, v_url, v_line, v_case.target),
      format('SELECT public.tenant_claude_route_save(%L, ''קלוד'', ARRAY[''0502222222''], %L, %L)', v_org, v_line, v_case.target)
    ] LOOP
      IF pg_temp.qa_error_as(v_case.caller, v_refused) IS NULL THEN
        RAISE EXCEPTION 'must be refused: %, by %', v_case.what, left(v_refused, 45);
      END IF;
    END LOOP;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.tenant_claude_links WHERE tenant_id IN (v_org, v_other)) THEN
    RAISE EXCEPTION 'a refused save must leave nothing';
  END IF;
  -- The internal check is not callable by a signed-in user.
  IF pg_temp.qa_error_as(v_super, format('SELECT public.tenant_claude_save_user(%L, %L)', v_org, v_owner)) IS NULL THEN
    RAISE EXCEPTION 'tenant_claude_save_user must stay internal';
  END IF;

  -- Only a phone an admin set opens, for another admin or on one's own, and a new connection needs one.
  IF pg_temp.qa_error_as(v_owner, format(v_both, v_org, v_url, 'קלוד', '0502222222', v_line, NULL)) IS NULL THEN
    RAISE EXCEPTION 'an own save must not open a phone no admin set';
  END IF;
  FOREACH v_refused IN ARRAY ARRAY['0502222222', 'none'] LOOP
    IF pg_temp.qa_error_as(v_super, format(v_both, v_org, v_url, 'קלוד', v_refused, v_line, v_owner)) IS NULL THEN
      RAISE EXCEPTION 'a phone no admin set must not open: %', v_refused;
    END IF;
  END LOOP;
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES
    (v_org, v_owner, '972502222222'), (v_org, v_admin, '972504444444');

  -- A phone an admin wrote as +972 (0)50… is the same phone, however it is named later.
  v_refused := COALESCE(
    pg_temp.qa_error_as(v_owner,
      format('SELECT public.tenant_member_phone_save(%L, %L, ''+972 (0)50-444-4444'')', v_org, v_admin)),
    pg_temp.qa_error_as(v_admin, format(v_both, v_org, v_url, 'QAzero', '+972 50-444-4444', NULL, NULL)));
  IF v_refused IS NOT NULL THEN
    RAISE EXCEPTION 'a phone set with a zero after 972 must count: %', v_refused;
  END IF;

  -- Another member's phone does not open, also one an admin set: neither on one's own connection
  -- nor on one a super admin saves for somebody.
  IF pg_temp.qa_error_as(v_owner, format(v_both, v_org, v_url, 'קלוד', '0504444444', v_line, NULL)) IS NULL
    OR pg_temp.qa_error_as(v_super, format(v_both, v_org, v_url, 'קלוד', '0504444444', v_line, v_owner)) IS NULL THEN
    RAISE EXCEPTION 'only the phone of the member whose Claude it is may open';
  END IF;

  -- A super admin saves for an org admin: the link is the admin's, with the phones named.
  v_refused := pg_temp.qa_error_as(v_super, format(v_both, v_org, v_url, 'קלוד', '0502222222', v_line, v_owner));
  IF v_refused IS NOT NULL THEN
    RAISE EXCEPTION 'a super admin must be able to save for an org admin: %', v_refused;
  END IF;
  SELECT r.id INTO v_route
  FROM public.tenant_claude_links l
  JOIN public.tenant_claude_routes r ON r.tenant_id = l.tenant_id AND r.link_id = l.id
  WHERE l.tenant_id = v_org AND l.user_id = v_owner AND l.saved_by = v_super
    AND l.integration_id = v_line AND r.active AND r.allowed_phones = ARRAY['0502222222'];
  IF v_route IS NULL OR EXISTS (SELECT 1 FROM public.tenant_claude_links WHERE user_id = v_super) THEN
    RAISE EXCEPTION 'the connection must belong to the member it was saved for';
  END IF;

  -- With the connection there, whoever may not save it still may not change its route.
  FOR v_case IN SELECT * FROM (VALUES (v_admin), (v_listed), (v_stranger)) AS c(caller) LOOP
    IF pg_temp.qa_error_as(v_case.caller, format(
        'SELECT public.tenant_claude_route_save(%L, ''אחר'', ARRAY[''0502222222''], %L, %L)', v_org, v_line, v_owner)) IS NULL
      OR (SELECT wake_word FROM public.tenant_claude_routes WHERE id = v_route) <> 'קלוד' THEN
      RAISE EXCEPTION 'only the owner or a super admin changes a saved route';
    END IF;
  END LOOP;

  -- Saved again without phones, it keeps the ones it has, also when all are closed.
  FOREACH v_phones SLICE 1 IN ARRAY ARRAY[ARRAY['0509999999'], ARRAY['0502222222']] LOOP
    UPDATE public.tenant_claude_routes SET allowed_phones = v_phones WHERE id = v_route;
    v_refused := pg_temp.qa_error_as(v_super, format(v_keep, v_org, v_url, v_line, v_owner));
    IF v_refused IS NOT NULL OR (SELECT allowed_phones FROM public.tenant_claude_routes WHERE id = v_route) <> v_phones THEN
      RAISE EXCEPTION 'a save without phones must keep the saved ones: %', v_refused;
    END IF;
  END LOOP;
  UPDATE public.tenant_claude_routes SET allowed_phones = '{}' WHERE id = v_route;
  v_refused := pg_temp.qa_error_as(v_super, format(v_keep, v_org, v_url, v_line, v_owner));
  IF v_refused IS NOT NULL OR (SELECT cardinality(allowed_phones) FROM public.tenant_claude_routes WHERE id = v_route) <> 0 THEN
    RAISE EXCEPTION 'a connection closed to everyone must stay closed: %', v_refused;
  END IF;
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['0502222222'] WHERE id = v_route;

  -- The member's own Claude answers, and the super admin's does not.
  INSERT INTO public.tenant_claude_requests (tenant_id, route_id, integration_id, chat_phone, reply_key_hash)
  VALUES (v_org, v_route, v_line, '972502222222', encode(sha256(convert_to('qa-key', 'UTF8')), 'hex'))
  RETURNING id INTO v_request;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_org, v_super, v_request, 'qa-key');
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'whoever saved it must not answer in the member''s place';
  END IF;
  SELECT count(*) INTO v_rows FROM public.tenant_claude_request_reply(v_org, v_owner, v_request, 'qa-key');
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'the member''s own Claude must answer';
  END IF;

  -- Saved for a member on the list, the route takes the phone the admin set, not the one named.
  v_refused := pg_temp.qa_error_as(v_super, format(v_both, v_org, v_url, 'קלוד', '0503333333', v_line, v_listed));
  IF v_refused IS NOT NULL OR NOT EXISTS (
    SELECT 1
    FROM public.tenant_claude_links l
    JOIN public.tenant_claude_routes r ON r.tenant_id = l.tenant_id AND r.link_id = l.id
    WHERE l.tenant_id = v_org AND l.user_id = v_listed AND r.active AND r.allowed_phones = ARRAY['972501111111']
  ) THEN
    RAISE EXCEPTION 'a listed member''s route must take the phone the admin set: %', v_refused;
  END IF;

  -- The clash check holds for a save on behalf, and the caller's own save still works without it.
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972504444444'] WHERE id = v_route;
  IF COALESCE(pg_temp.qa_error_as(v_super, format(v_both, v_org, v_url, 'קלוד', '0504444444', v_line, v_admin)), '')
      NOT LIKE '%already wake another Claude%' THEN
    RAISE EXCEPTION 'a phone and word must wake one Claude on a line';
  END IF;
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['0502222222'] WHERE id = v_route;
  v_refused := pg_temp.qa_error_as(v_admin,
    format('SELECT public.tenant_claude_connection_save(%L, %L, repeat(''t'', 40), ''קלוד'', ARRAY[''0504444444''], %L)', v_org, v_url, v_line));
  IF v_refused IS NOT NULL OR NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_links WHERE tenant_id = v_org AND user_id = v_admin AND saved_by = v_admin
  ) THEN
    RAISE EXCEPTION 'an org admin must still save their own connection: %', v_refused;
  END IF;

  -- A member who left the org can no longer be saved for.
  DELETE FROM public.tenant_users WHERE tenant_id = v_org AND user_id = v_owner;
  IF pg_temp.qa_error_as(v_super, format(v_both, v_org, v_url, 'קלוד', '0502222222', v_line, v_owner)) IS NULL THEN
    RAISE EXCEPTION 'a user who left the org must be refused';
  END IF;
END;
$test$;

ROLLBACK;
