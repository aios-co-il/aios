-- Shared CRM table visible in child tenant via provision client mapping (rollback harness).
BEGIN;
DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_agency uuid;
  v_child uuid;
  v_child_agency uuid;
  v_client uuid;
  v_child_client uuid;
  v_owner uuid;
  v_member uuid;
  v_table uuid;
  v_ok boolean;
BEGIN
  SELECT ur.tenant_id, ur.user_id
  INTO v_agency, v_owner
  FROM public.user_roles AS ur
  WHERE ur.role = 'owner'::public.app_role
    AND NOT public.is_super_admin(ur.user_id)
  LIMIT 1;

  IF v_agency IS NULL THEN
    RAISE NOTICE 'skip';
    RETURN;
  END IF;

  v_member := gen_random_uuid();
  INSERT INTO auth.users (id, email)
  VALUES (v_member, 'qa-ctst-' || v_tag || '@example.test');

  INSERT INTO public.tenants (name, slug, status, org_type)
  VALUES ('QA child tbl ' || v_tag, 'qa-tbl-' || v_tag, 'active', 'organization')
  RETURNING id INTO v_child;

  INSERT INTO public.tenant_users (tenant_id, user_id, role)
  VALUES (v_child, v_member, 'member');
  INSERT INTO public.user_roles (user_id, role, tenant_id)
  VALUES (v_member, 'owner'::public.app_role, v_child);

  SELECT c.id INTO v_client FROM public.clients c WHERE c.tenant_id = v_agency LIMIT 1;
  IF v_client IS NULL THEN
    RAISE EXCEPTION 'need agency client';
  END IF;

  INSERT INTO public.agencies (tenant_id, name, is_default, status)
  VALUES (v_child, 'QA child agency ' || v_tag, true, 'active')
  RETURNING id INTO v_child_agency;

  INSERT INTO public.clients (tenant_id, agency_id, name, status)
  VALUES (v_child, v_child_agency, 'Child ' || v_tag, 'active')
  RETURNING id INTO v_child_client;

  INSERT INTO public.client_tenant_provisions (
    source_client_id, source_tenant_id, child_tenant_id, child_client_id, created_by
  ) VALUES (v_client, v_agency, v_child, v_child_client, v_owner);

  INSERT INTO public.crm_tables (tenant_id, name, slug, client_id)
  VALUES (v_agency, 'Report ' || v_tag, 'qa-rpt-' || v_tag, v_client)
  RETURNING id INTO v_table;

  INSERT INTO public.crm_tables_shared_tenants (crm_table_id, tenant_id, shared_by)
  VALUES (v_table, v_child, v_owner);

  SELECT public.user_can_access_crm_table(v_member, v_table) INTO v_ok;
  IF NOT coalesce(v_ok, false) THEN
    RAISE EXCEPTION 'child owner should access shared agency table via child_client';
  END IF;
END
$test$;
ROLLBACK;