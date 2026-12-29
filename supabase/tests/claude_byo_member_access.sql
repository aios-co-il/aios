-- AIOS × Claude (20261229100000_claude_byo_member_access): the phone the org already holds for a
-- member is only suggested; a connection's owner or a super admin opens and closes phones on it,
-- nobody else; only the phone an admin set for the connection's owner opens; a cleared phone or a
-- member who left closes.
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
  v_staff uuid := gen_random_uuid();
  v_twin uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_users uuid[];
  v_org uuid;
  v_other uuid;
  v_camp uuid;
  v_far_camp uuid;
  v_link uuid;
  v_known text;
  v_role text;
  v_error text;
  v_case record;
  v_url constant text := 'https://api.anthropic.com/v1/claude_code/routines/trig_QA' || 'test/fire';
  v_set constant text := 'SELECT public.tenant_claude_phone_set(%L, %L, %L, %L)';
  v_name constant text := 'SELECT public.tenant_member_phone_save(%L, %L, %L)';
BEGIN
  v_users := ARRAY[v_super, v_owner, v_admin, v_staff, v_twin, v_stranger];
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-byo-acc-' || u || '@example.invalid' FROM unnest(v_users) AS u;
  INSERT INTO public.profiles (id, email)
  SELECT u, 'qa-byo-acc-' || u || '@example.invalid' FROM unnest(v_users) AS u
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_super, 'super_admin');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK org', 'qa-byo-a-org-' || v_tag) RETURNING id INTO v_org;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-byo-a-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_org, v_owner, 'admin'), (v_org, v_admin, 'admin'),
    (v_org, v_staff, 'member'), (v_org, v_twin, 'member'), (v_other, v_stranger, 'admin');
  INSERT INTO public.tenant_claude_settings (tenant_id, claude_byo_enabled) VALUES (v_org, true);

  -- The staff record of this org is suggested before the profile; one of another org never is.
  INSERT INTO public.campaigners (tenant_id, full_name, phone)
  VALUES (v_org, 'QA Staff', '050-222-2222') RETURNING id INTO v_camp;
  INSERT INTO public.campaigners (tenant_id, full_name, phone)
  VALUES (v_other, 'QA Far', '0503333333') RETURNING id INTO v_far_camp;
  UPDATE public.profiles SET campaigner_id = v_camp, phone = '0509999999' WHERE id = v_staff;
  UPDATE public.profiles SET campaigner_id = v_far_camp WHERE id = v_admin;
  UPDATE public.profiles SET phone = '0501111111' WHERE id = v_owner;
  SELECT string_agg(k.phone || ':' || k.source, ',' ORDER BY k.phone) INTO v_known
  FROM public.tenant_member_known_phones(v_org) k;
  IF v_known IS DISTINCT FROM '972501111111:profile,972502222222:staff' THEN
    RAISE EXCEPTION 'the wrong phones are suggested: %', v_known;
  END IF;
  -- A staff record with the member's email counts, also when they are linked to another org's.
  UPDATE public.campaigners SET email = ' QA-byo-acc-' || v_admin || '@example.invalid' WHERE id IN (v_camp, v_far_camp);
  UPDATE public.profiles SET campaigner_id = NULL WHERE id = v_staff;
  SELECT string_agg(k.phone, ',') INTO v_known
  FROM public.tenant_member_known_phones(v_org) k WHERE k.user_id = v_admin;
  IF v_known IS DISTINCT FROM '972502222222' THEN
    RAISE EXCEPTION 'the staff record with the member''s email must be suggested: %', v_known;
  END IF;
  UPDATE public.campaigners SET email = NULL WHERE id IN (v_camp, v_far_camp);
  UPDATE public.profiles SET campaigner_id = v_camp WHERE id = v_staff;
  -- A phone two members hold is nobody's.
  UPDATE public.profiles SET phone = '972502222222' WHERE id = v_twin;
  IF EXISTS (SELECT 1 FROM public.tenant_member_known_phones(v_org) k WHERE k.phone = '972502222222') THEN
    RAISE EXCEPTION 'a phone of two members must not be suggested';
  END IF;
  UPDATE public.profiles SET phone = NULL WHERE id = v_twin;
  FOR v_case IN SELECT * FROM (VALUES (v_staff), (v_stranger)) AS c(caller) LOOP
    IF pg_temp.qa_error_as(v_case.caller, format('SELECT public.tenant_member_phone_list(%L)', v_org)) IS NULL THEN
      RAISE EXCEPTION 'only an admin of the org reads its phones';
    END IF;
  END LOOP;
  IF pg_temp.qa_error_as(v_owner, format('SELECT public.tenant_member_known_phones(%L)', v_org)) IS NULL THEN
    RAISE EXCEPTION 'the suggestions are read only through the list';
  END IF;

  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_org, v_owner, '972501111111');
  v_error := pg_temp.qa_error_as(v_owner, format(
    'SELECT public.tenant_claude_connection_save(%L, %L, repeat(''t'', 40), %L, ARRAY[%L])',
    v_org, v_url, 'QAword', '972501111111'));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'the owner must save: %', v_error;
  END IF;
  SELECT id INTO v_link FROM public.tenant_claude_links WHERE tenant_id = v_org AND user_id = v_owner;

  -- The owner's own suggested phone opens nothing until an admin sets it.
  DELETE FROM public.tenant_member_phones WHERE tenant_id = v_org AND user_id = v_owner;
  IF pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '972501111111', true)) IS NULL THEN
    RAISE EXCEPTION 'a phone no admin set must not open';
  END IF;
  INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_org, v_owner, '972501111111');
  v_error := pg_temp.qa_error_as(v_owner, format(v_name, v_org, v_staff, '0502222222'));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'the owner must set the phone: %', v_error;
  END IF;

  -- Another member's phone opens for nobody, also once an admin set it: they would be answered with
  -- the owner's permissions.
  FOR v_case IN SELECT * FROM (VALUES (v_owner), (v_super)) AS c(caller) LOOP
    IF pg_temp.qa_error_as(v_case.caller, format(v_set, v_org, v_link, '972502222222', true)) IS NULL THEN
      RAISE EXCEPTION 'only the phone of the member whose Claude it is may open';
    END IF;
  END LOOP;

  -- Everyone who may not open or close it: another admin, the member, another org's admin, and
  -- anyone naming the wrong org.
  FOR v_case IN SELECT * FROM (VALUES
      (v_admin, v_org), (v_staff, v_org), (v_stranger, v_org), (v_stranger, v_other), (v_super, v_other)
    ) AS c(caller, org), (VALUES (true), (false)) AS a(allowed)
  LOOP
    IF pg_temp.qa_error_as(v_case.caller,
      format(v_set, v_case.org, v_link, '972502222222', v_case.allowed)) IS NULL THEN
      RAISE EXCEPTION 'only the owner or a super admin changes who reaches a connection';
    END IF;
  END LOOP;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  IF EXISTS (SELECT 1 FROM public.tenant_claude_connections(v_org)) THEN
    RAISE EXCEPTION 'another admin must not see the connection';
  END IF;

  -- A typed phone from before closes whichever way it was written, also when its member's is
  -- cleared; another country's with the same ending stays.
  FOREACH v_known IN ARRAY ARRAY['0502222222', '00972502222222', '9720502222222'] LOOP
    UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY[v_known, '447502222222'] WHERE link_id = v_link;
    v_error := pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '972502222222', false));
    IF v_error IS NOT NULL OR (SELECT allowed_phones FROM public.tenant_claude_routes WHERE link_id = v_link)
        <> ARRAY['447502222222'] THEN
      RAISE EXCEPTION 'blocking must close % and nothing else: %', v_known, v_error;
    END IF;
    UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY[v_known, '447502222222'] WHERE link_id = v_link;
    DELETE FROM public.tenant_member_phones WHERE tenant_id = v_org AND user_id = v_staff;
    IF (SELECT allowed_phones FROM public.tenant_claude_routes WHERE link_id = v_link) <> ARRAY['447502222222'] THEN
      RAISE EXCEPTION 'clearing a phone must close % and nothing else', v_known;
    END IF;
    INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_org, v_staff, '972502222222');
  END LOOP;
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972501111111'] WHERE link_id = v_link;

  -- The connection of someone who is no longer an admin: a super admin closes it, they do not.
  UPDATE public.tenant_users SET role = 'member' WHERE tenant_id = v_org AND user_id = v_owner;
  IF pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '972501111111', false)) IS NULL THEN
    RAISE EXCEPTION 'a former admin must not change who reaches the connection';
  END IF;
  v_error := pg_temp.qa_error_as(v_super, format(v_set, v_org, v_link, '972501111111', false));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'a super admin must be able to close a former admin''s connection: %', v_error;
  END IF;
  UPDATE public.tenant_users SET role = 'admin' WHERE tenant_id = v_org AND user_id = v_owner;
  -- A phone from before, of another member.
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972502222222'] WHERE link_id = v_link;

  -- The owner opens their own, twice without a double, next to it; a super admin closes that one.
  v_error := COALESCE(
    pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '0501111111', true)),
    pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '972501111111', true)),
    pg_temp.qa_error_as(v_super, format(v_set, v_org, v_link, '0501111111', false)));
  IF v_error IS NOT NULL OR (SELECT allowed_phones FROM public.tenant_claude_routes WHERE link_id = v_link)
      <> ARRAY['972502222222'] THEN
    RAISE EXCEPTION 'opening and closing must change only that phone: %', v_error;
  END IF;

  -- A phone of another country with the same ending is another phone, and an access change leaves
  -- the connection's place for the in-app chat.
  v_error := pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '447502222222', false));
  IF v_error IS NOT NULL OR (SELECT allowed_phones FROM public.tenant_claude_routes WHERE link_id = v_link)
      <> ARRAY['972502222222'] THEN
    RAISE EXCEPTION 'closing a foreign phone must leave the local one: %', v_error;
  END IF;
  UPDATE public.tenant_claude_routes
  SET allowed_phones = ARRAY['972502222222', '447502222222'], updated_at = '2020-01-01'
  WHERE link_id = v_link;
  v_error := pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '447502222222', false));
  IF v_error IS NOT NULL OR NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_routes
    WHERE link_id = v_link AND allowed_phones = ARRAY['972502222222'] AND updated_at = '2020-01-01'
  ) THEN
    RAISE EXCEPTION 'any phone closes, and only the phones change: %', v_error;
  END IF;
  v_error := COALESCE(
    pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '447502222222', false)),
    pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '972502222222', true)));
  IF v_error IS NOT NULL OR (SELECT updated_at FROM public.tenant_claude_routes WHERE link_id = v_link) <> '2020-01-01' THEN
    RAISE EXCEPTION 'a switch that changes nothing must leave the connection as it was: %', v_error;
  END IF;

  -- The same phone written another way stays open, and is stored in one form.
  UPDATE public.tenant_member_phones SET phone = '9720502222222' WHERE tenant_id = v_org AND user_id = v_staff;
  v_error := pg_temp.qa_error_as(v_owner, format(v_name, v_org, v_staff, '+972 (0)50-222-2222'));
  IF v_error IS NOT NULL
    OR (SELECT phone FROM public.tenant_member_phones WHERE tenant_id = v_org AND user_id = v_staff) <> '972502222222'
    OR (SELECT cardinality(allowed_phones) FROM public.tenant_claude_routes WHERE link_id = v_link) <> 1 THEN
    RAISE EXCEPTION 'writing the same phone another way must not close it: %', v_error;
  END IF;

  -- On the member list the phone of the member's own connection stays when it is cleared here; once
  -- they are an admin that list decides nothing, and it closes.
  INSERT INTO public.tenant_claude_members (tenant_id, user_id, phone) VALUES (v_org, v_owner, '972502222222');
  FOREACH v_role IN ARRAY ARRAY['member', 'admin'] LOOP
    UPDATE public.tenant_users SET role = v_role WHERE tenant_id = v_org AND user_id = v_owner;
    DELETE FROM public.tenant_member_phones WHERE tenant_id = v_org AND user_id = v_staff;
    IF (SELECT cardinality(allowed_phones) FROM public.tenant_claude_routes WHERE link_id = v_link)
        <> (CASE v_role WHEN 'member' THEN 1 ELSE 0 END) THEN
      RAISE EXCEPTION 'a cleared phone must stay for a listed member and close for an admin: %', v_role;
    END IF;
    INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (v_org, v_staff, '972502222222');
  END LOOP;
  DELETE FROM public.tenant_claude_members WHERE tenant_id = v_org AND user_id = v_owner;
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972502222222'] WHERE link_id = v_link;

  -- A connection that was switched off is listed as such, and its phones do not change.
  UPDATE public.tenant_claude_routes SET active = false WHERE link_id = v_link;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  IF (SELECT active FROM public.tenant_claude_connections(v_org) WHERE link_id = v_link) IS DISTINCT FROM false
    OR pg_temp.qa_error_as(v_owner, format(v_set, v_org, v_link, '972502222222', false)) IS NULL THEN
    RAISE EXCEPTION 'a connection that is off must be listed as off and not change';
  END IF;
  UPDATE public.tenant_claude_routes SET active = true WHERE link_id = v_link;

  -- The member changes their own profile phone: nothing opens. An admin changes the set phone, or
  -- the member leaves: the old one closes.
  UPDATE public.profiles SET phone = '0507777777' WHERE id = v_staff;
  IF (SELECT allowed_phones FROM public.tenant_claude_routes WHERE link_id = v_link) <> ARRAY['972502222222'] THEN
    RAISE EXCEPTION 'a profile phone must not change access';
  END IF;
  v_error := pg_temp.qa_error_as(v_owner, format(v_name, v_org, v_staff, '0504444444'));
  IF v_error IS NOT NULL OR (SELECT cardinality(allowed_phones) FROM public.tenant_claude_routes WHERE link_id = v_link) <> 0 THEN
    RAISE EXCEPTION 'the earlier phone must close, and the new one must not open by itself: %', v_error;
  END IF;
  UPDATE public.tenant_claude_routes SET allowed_phones = ARRAY['972504444444'] WHERE link_id = v_link;
  DELETE FROM public.tenant_users WHERE tenant_id = v_org AND user_id = v_staff;
  IF (SELECT cardinality(allowed_phones) FROM public.tenant_claude_routes WHERE link_id = v_link) <> 0 THEN
    RAISE EXCEPTION 'a member who left must not reach the connection';
  END IF;
END;
$test$;

ROLLBACK;
