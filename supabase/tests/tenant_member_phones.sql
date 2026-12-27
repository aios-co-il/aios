-- Member phones (20261226100000_tenant_member_phones): only an org admin sets a member's phone,
-- admins included; the org's Claude is told a member's name only for that whole phone; a name
-- WhatsApp gave is marked as not verified; another org's phones name nobody. Synthetic users and
-- orgs, rolled back.
BEGIN;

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
  v_owner uuid := gen_random_uuid();
  v_member uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_own uuid;
  v_other uuid;
  v_label text;
  v_error text;
  v_save constant text := 'SELECT public.tenant_member_phone_save(%L, %L, %L)';
  v_list constant text := 'SELECT count(*) FROM public.tenant_member_phone_list(%L)';
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-member-phones-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_member, v_stranger]) AS u;
  INSERT INTO public.profiles (id, email, full_name)
  SELECT u, 'qa-member-phones-' || u || '@example.invalid', n
  FROM unnest(ARRAY[v_owner, v_member, v_stranger], ARRAY['QA Owner', 'QA Member', 'QA Stranger']) AS t(u, n)
  ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK own', 'qa-mph-own-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK other', 'qa-mph-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'admin'),
    (v_own, v_member, 'member'),
    (v_other, v_stranger, 'admin');

  -- A member cannot set any phone, their own included, nor read the list.
  IF pg_temp.qa_error_as(v_member, format(v_save, v_own, v_member, '0501234567')) IS NULL THEN
    RAISE EXCEPTION 'a member must not set their own phone';
  END IF;
  IF pg_temp.qa_error_as(v_member, format(v_list, v_own)) IS NULL THEN
    RAISE EXCEPTION 'a member must not read the org''s phones';
  END IF;
  -- An admin of another org cannot reach this one, nor set a phone for a non-member.
  IF pg_temp.qa_error_as(v_stranger, format(v_save, v_own, v_member, '0501234567')) IS NULL THEN
    RAISE EXCEPTION 'another org''s admin must not set a phone here';
  END IF;
  IF pg_temp.qa_error_as(v_owner, format(v_save, v_own, v_stranger, '0501234567')) IS NULL THEN
    RAISE EXCEPTION 'a phone must not be set for someone outside the org';
  END IF;
  -- Nothing is direct: the table takes no write from a signed-in user.
  IF pg_temp.qa_error_as(v_owner, format(
    'INSERT INTO public.tenant_member_phones (tenant_id, user_id, phone) VALUES (%L, %L, ''972501234567'')',
    v_own, v_member)) IS NULL THEN
    RAISE EXCEPTION 'the table must take writes only through the functions';
  END IF;

  -- Unknown before any phone; a WhatsApp name is marked as not verified.
  IF public.tenant_claude_sender_label(v_own, '972507777777', NULL) <> 'unknown' THEN
    RAISE EXCEPTION 'an unset phone must stay unknown';
  END IF;
  v_label := public.tenant_claude_sender_label(v_own, '972507777777', 'QA Owner');
  IF v_label NOT LIKE '%not verified%' THEN
    RAISE EXCEPTION 'a WhatsApp name must be marked as not verified, got %', v_label;
  END IF;

  -- The admin sets their own phone and a member's; both list.
  v_error := pg_temp.qa_error_as(v_owner, format(v_save, v_own, v_owner, '050-777-7777'));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must set their own phone: %', v_error;
  END IF;
  v_error := pg_temp.qa_error_as(v_owner, format(v_save, v_own, v_member, '0508888888'));
  IF v_error IS NOT NULL THEN
    RAISE EXCEPTION 'an admin must set a member''s phone: %', v_error;
  END IF;
  -- One phone is one member.
  IF pg_temp.qa_error_as(v_owner, format(v_save, v_own, v_member, '0507777777')) IS NULL THEN
    RAISE EXCEPTION 'two members must not share a phone';
  END IF;

  v_label := public.tenant_claude_sender_label(v_own, '972507777777', 'someone else');
  IF v_label NOT LIKE 'QA Owner, an admin of the org (verified%' THEN
    RAISE EXCEPTION 'the admin must be named by their set phone, got %', v_label;
  END IF;
  v_label := public.tenant_claude_sender_label(v_own, '972508888888', NULL);
  IF v_label NOT LIKE 'QA Member, a member of the org (verified%' THEN
    RAISE EXCEPTION 'the member must be named by their set phone, got %', v_label;
  END IF;
  -- Only the whole number names: the same last nine digits abroad do not.
  IF public.tenant_claude_sender_label(v_own, '1507777777', NULL) <> 'unknown' THEN
    RAISE EXCEPTION 'a partial match must not name a member';
  END IF;
  -- Another org knows nothing of these phones.
  IF public.tenant_claude_sender_label(v_other, '972507777777', NULL) <> 'unknown' THEN
    RAISE EXCEPTION 'a phone must name a member only in its own org';
  END IF;

  -- Leaving the org removes the phone, and the sender is unknown again.
  DELETE FROM public.tenant_users WHERE tenant_id = v_own AND user_id = v_member;
  IF public.tenant_claude_sender_label(v_own, '972508888888', NULL) <> 'unknown' THEN
    RAISE EXCEPTION 'a member who left must not be named';
  END IF;

  -- The admin clears their phone.
  v_error := pg_temp.qa_error_as(v_owner, format(
    'SELECT public.tenant_member_phone_remove(%L, %L)', v_own, v_owner));
  IF v_error IS NOT NULL OR public.tenant_claude_sender_label(v_own, '972507777777', NULL) <> 'unknown' THEN
    RAISE EXCEPTION 'a cleared phone must name nobody: %', v_error;
  END IF;
END;
$test$;

ROLLBACK;
