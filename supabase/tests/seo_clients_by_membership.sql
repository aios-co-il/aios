-- SEO clients by membership (20261214150000_seo_clients_by_membership): an
-- SEO user in two organizations reads the SEO clients of both while either one
-- is open, never a client that is not SEO-tagged, never an organization they
-- left (a user_roles row without membership), and user_can_access_client
-- agrees. Synthetic users and tenants inside one transaction that is rolled
-- back.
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
  v_seo uuid := gen_random_uuid();
  v_open uuid;
  v_other uuid;
  v_left uuid;
  v_agency_open uuid;
  v_agency_other uuid;
  v_agency_left uuid;
  v_seo_open uuid;
  v_seo_other uuid;
  v_plain_other uuid;
  v_seo_left uuid;
  v_seen uuid[];
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_seo, 'qa-seo-membership-' || v_seo || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK seo open', 'qa-seo-open-' || v_tag) RETURNING id INTO v_open;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK seo other', 'qa-seo-other-' || v_tag) RETURNING id INTO v_other;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK seo left', 'qa-seo-left-' || v_tag) RETURNING id INTO v_left;

  -- SEO member of open (membership role) and other (user_roles row); in left
  -- only a user_roles row remains, as after removal from that organization.
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_open, v_seo, 'seo'),
    (v_other, v_seo, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES
    (v_seo, 'seo', v_open),
    (v_seo, 'seo', v_other),
    (v_seo, 'seo', v_left);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES (v_seo, v_open);

  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK open', v_open) RETURNING id INTO v_agency_open;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK other', v_other) RETURNING id INTO v_agency_other;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK left', v_left) RETURNING id INTO v_agency_left;
  INSERT INTO public.clients (name, tenant_id, agency_id, is_seo_client)
  VALUES ('QA ROLLBACK seo open', v_open, v_agency_open, true) RETURNING id INTO v_seo_open;
  INSERT INTO public.clients (name, tenant_id, agency_id, services)
  VALUES ('QA ROLLBACK seo other', v_other, v_agency_other, '["seo"]'::jsonb) RETURNING id INTO v_seo_other;
  INSERT INTO public.clients (name, tenant_id, agency_id)
  VALUES ('QA ROLLBACK plain other', v_other, v_agency_other) RETURNING id INTO v_plain_other;
  INSERT INTO public.clients (name, tenant_id, agency_id, is_seo_client)
  VALUES ('QA ROLLBACK seo left', v_left, v_agency_left, true) RETURNING id INTO v_seo_left;

  -- With open active, the SEO client of the other organization is readable
  -- (the old policy hid it); the plain client and the left one are not.
  PERFORM pg_temp.qa_sign_in(v_seo);
  SET LOCAL ROLE authenticated;
  SELECT array_agg(id) INTO v_seen FROM public.clients
  WHERE id IN (v_seo_open, v_seo_other, v_plain_other, v_seo_left);
  RESET ROLE;

  IF NOT (v_seo_open = ANY(v_seen)) THEN
    RAISE EXCEPTION 'seo: the open organization''s SEO client must be readable';
  END IF;
  IF NOT (v_seo_other = ANY(v_seen)) THEN
    RAISE EXCEPTION 'seo: the SEO client of their other organization must be readable';
  END IF;
  IF v_plain_other = ANY(v_seen) THEN
    RAISE EXCEPTION 'seo: a client that is not SEO-tagged must stay hidden';
  END IF;
  IF v_seo_left = ANY(v_seen) THEN
    RAISE EXCEPTION 'seo: an organization they are not a member of must stay hidden';
  END IF;

  -- user_can_access_client (crm_tables policies) agrees.
  IF NOT public.user_can_access_client(v_seo, v_seo_other) THEN
    RAISE EXCEPTION 'seo: user_can_access_client must accept the other organization''s SEO client';
  END IF;
  IF public.user_can_access_client(v_seo, v_plain_other) THEN
    RAISE EXCEPTION 'seo: user_can_access_client must refuse a client that is not SEO-tagged';
  END IF;
  IF public.user_can_access_client(v_seo, v_seo_left) THEN
    RAISE EXCEPTION 'seo: user_can_access_client must refuse an organization they left';
  END IF;

  -- anon cannot call the helper.
  IF has_function_privilege('anon', 'public.user_has_seo_role_in_tenant(uuid, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute user_has_seo_role_in_tenant';
  END IF;

  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;
SELECT 'SEO clients by membership: other organization, untagged client, left organization and anon passed' AS result;
ROLLBACK;
