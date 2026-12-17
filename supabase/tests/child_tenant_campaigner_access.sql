-- sync_child_tenant_campaigner_access: grant/revoke team_manager on child tenant (rollback harness).
BEGIN;
DO $test$
DECLARE
  v_tag text := left(gen_random_uuid()::text, 8);
  v_source_tenant uuid;
  v_child_tenant uuid;
  v_client uuid;
  v_owner uuid;
  v_campaigner uuid;
  v_camp_user uuid;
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
  VALUES ('QA child camp ' || v_tag, 'qa-ch-c-' || v_tag, 'active', 'organization')
  RETURNING id INTO v_child_tenant;

  SELECT c.id INTO v_client
  FROM public.clients AS c
  WHERE c.tenant_id = v_source_tenant
  LIMIT 1;

  IF v_client IS NULL THEN
    RAISE EXCEPTION 'need a client on source tenant';
  END IF;

  SELECT c.id, p.id
  INTO v_campaigner, v_camp_user
  FROM public.campaigners AS c
  JOIN public.profiles AS p ON p.campaigner_id = c.id
  WHERE c.tenant_id = v_source_tenant
  LIMIT 1;

  IF v_campaigner IS NULL THEN
    RAISE NOTICE 'skip: no campaigner with profile';
    RETURN;
  END IF;

  INSERT INTO public.client_tenant_provisions (
    source_client_id, source_tenant_id, child_tenant_id, created_by
  ) VALUES (v_client, v_source_tenant, v_child_tenant, v_owner);

  INSERT INTO public.client_team (client_id, campaigner_id)
  VALUES (v_client, v_campaigner);

  PERFORM public.sync_child_tenant_campaigner_access(v_client);

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE tenant_id = v_child_tenant
      AND user_id = v_camp_user
      AND role = 'team_manager'::public.app_role
  ) THEN
    RAISE EXCEPTION 'expected team_manager on child for campaigner user';
  END IF;

  DELETE FROM public.client_team
  WHERE client_id = v_client AND campaigner_id = v_campaigner;

  PERFORM public.sync_child_tenant_campaigner_access(v_client);

  IF EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE tenant_id = v_child_tenant
      AND user_id = v_camp_user
      AND role = 'team_manager'::public.app_role
  ) THEN
    RAISE EXCEPTION 'team_manager should be revoked after unassign';
  END IF;
END
$test$;
ROLLBACK;