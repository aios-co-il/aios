-- SEO role creates clients (20261214160000_seo_role_creates_clients): an SEO
-- member opens a client in their active organization, as a campaigner does,
-- with the flags they chose, and reads back an SEO-tagged one; a plain
-- member is still refused, an SEO member cannot open one in another
-- organization, and anon cannot execute the function. Synthetic users and tenants inside one transaction that is
-- rolled back.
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
  v_member uuid := gen_random_uuid();
  v_own uuid;
  v_foreign uuid;
  v_agency uuid;
  v_foreign_agency uuid;
  v_client uuid;
  v_read boolean;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-seo-create-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_seo, v_member]) AS u;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK seo create', 'qa-seo-create-' || v_tag) RETURNING id INTO v_own;
  INSERT INTO public.tenants (name, slug)
  VALUES ('QA ROLLBACK seo create foreign', 'qa-seo-create-f-' || v_tag) RETURNING id INTO v_foreign;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK seo agency', v_own) RETURNING id INTO v_agency;
  INSERT INTO public.agencies (name, tenant_id) VALUES ('QA ROLLBACK foreign agency', v_foreign) RETURNING id INTO v_foreign_agency;

  -- The SEO user holds only the SEO role in own; the member has no role.
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_seo, 'seo'),
    (v_own, v_member, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (v_seo, 'seo', v_own);
  INSERT INTO public.user_active_tenant (user_id, tenant_id) VALUES
    (v_seo, v_own),
    (v_member, v_own);

  -- The SEO user opens an SEO client in their organization (refused before)
  -- and reads it back.
  PERFORM pg_temp.qa_sign_in(v_seo);
  SET LOCAL ROLE authenticated;
  v_client := public.create_client_with_assignment(
    p_tenant_id => v_own, p_agency_id => v_agency, p_name => 'QA ROLLBACK seo client',
    p_is_seo_client => true, p_services => ARRAY['seo']);
  SELECT EXISTS (SELECT 1 FROM public.clients WHERE id = v_client) INTO v_read;
  RESET ROLE;

  IF NOT EXISTS (SELECT 1 FROM public.clients WHERE id = v_client AND tenant_id = v_own AND is_seo_client) THEN
    RAISE EXCEPTION 'seo: the new client must be stored in their organization';
  END IF;
  IF NOT v_read THEN
    RAISE EXCEPTION 'seo: the creator must be able to read their new SEO client';
  END IF;

  -- They may also open a client that is not SEO; it is stored as chosen.
  SET LOCAL ROLE authenticated;
  v_client := public.create_client_with_assignment(
    p_tenant_id => v_own, p_agency_id => v_agency, p_name => 'QA ROLLBACK ads client',
    p_services => ARRAY['ppc_meta']);
  RESET ROLE;

  IF NOT EXISTS (
    SELECT 1 FROM public.clients
    WHERE id = v_client AND NOT is_seo_client AND services = '["ppc_meta"]'::jsonb
  ) THEN
    RAISE EXCEPTION 'seo: a non-SEO client must be stored with the flags they chose';
  END IF;

  -- Another organization stays closed to them.
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.create_client_with_assignment(
      p_tenant_id => v_foreign, p_agency_id => v_foreign_agency, p_name => 'QA ROLLBACK foreign client');
    RAISE EXCEPTION 'seo: creating a client in another organization must be refused';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Not authorized%' THEN
      RAISE;
    END IF;
  END;
  RESET ROLE;

  -- A member without a role is still refused.
  PERFORM pg_temp.qa_sign_in(v_member);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.create_client_with_assignment(
      p_tenant_id => v_own, p_agency_id => v_agency, p_name => 'QA ROLLBACK member client');
    RAISE EXCEPTION 'member: creating a client without a role must be refused';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Not authorized%' THEN
      RAISE;
    END IF;
  END;
  RESET ROLE;

  IF has_function_privilege('anon',
    'public.create_client_with_assignment(uuid, uuid, text, text, text, text, text, numeric, numeric, text, text, boolean, text[], text, text)',
    'EXECUTE') THEN
    RAISE EXCEPTION 'anon must not execute create_client_with_assignment';
  END IF;

  PERFORM set_config('request.jwt.claims', '', true);
END
$test$;
SELECT 'SEO role creates clients: own organization (SEO and non-SEO), foreign organization, plain member and anon passed' AS result;
ROLLBACK;
