-- client_tenant_provisions: one child tenant per source client (rollback harness).
BEGIN;
DO $test$
DECLARE
  v_tag text := 'qa-ctp-' || gen_random_uuid();
  v_source_tenant uuid;
  v_child_tenant uuid;
  v_client uuid;
  v_owner uuid;
BEGIN
  SELECT ur.tenant_id, ur.user_id
  INTO v_source_tenant, v_owner
  FROM public.user_roles AS ur
  WHERE ur.role = 'owner'::public.app_role
    AND public.get_user_tenant_id(ur.user_id) = ur.tenant_id
    AND NOT public.is_super_admin(ur.user_id)
  LIMIT 1;

  IF v_source_tenant IS NULL THEN
    RAISE NOTICE 'skip: no owner tenant';
    RETURN;
  END IF;

  INSERT INTO public.tenants (name, slug, status, org_type)
  VALUES ('QA child ' || v_tag, 'qa-child-' || left(v_tag, 12), 'active', 'organization')
  RETURNING id INTO v_child_tenant;

  SELECT c.id INTO v_client
  FROM public.clients AS c
  WHERE c.tenant_id = v_source_tenant
  LIMIT 1;

  IF v_client IS NULL THEN
    RAISE EXCEPTION 'need a client on source tenant';
  END IF;

  INSERT INTO public.client_tenant_provisions (
    source_client_id, source_tenant_id, child_tenant_id, created_by
  ) VALUES (v_client, v_source_tenant, v_child_tenant, v_owner);

  BEGIN
    INSERT INTO public.client_tenant_provisions (
      source_client_id, source_tenant_id, child_tenant_id, created_by
    ) VALUES (v_client, v_source_tenant, gen_random_uuid(), v_owner);
    RAISE EXCEPTION 'duplicate source_client_id should fail';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END
$test$;
ROLLBACK;