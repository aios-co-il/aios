-- Rollback harness: only a super admin gets organizations from wa_gateway_super_admin_tenants,
-- and the client roles cannot call it.
BEGIN;
DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  u_super uuid := gen_random_uuid();
  u_owner uuid := gen_random_uuid();
  t_a uuid;
  t_b uuid;
  v_rows integer;
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-wgsa-' || u || '@example.invalid' FROM unnest(ARRAY[u_super, u_owner]) AS u;
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK a', 'qa-wgsa-a-' || v_tag) RETURNING id INTO t_a;
  INSERT INTO public.tenants (name, slug) VALUES ('QA ROLLBACK b', 'qa-wgsa-b-' || v_tag) RETURNING id INTO t_b;
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES (t_a, u_owner, 'owner'), (t_b, u_owner, 'owner');
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (u_owner, 'owner', t_a);
  INSERT INTO public.user_roles (user_id, role, tenant_id) VALUES (u_super, 'super_admin', NULL);

  SELECT count(*) INTO v_rows FROM public.wa_gateway_super_admin_tenants(u_super) s WHERE s.tenant_id IN (t_a, t_b);
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'A super admin does not get every organization (% of 2)', v_rows;
  END IF;

  -- Owning two organizations is not super admin: the gateway keeps such a user on one organization.
  SELECT count(*) INTO v_rows FROM public.wa_gateway_super_admin_tenants(u_owner);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'An organization owner got organizations as a super admin';
  END IF;
  SELECT count(*) INTO v_rows FROM public.wa_gateway_super_admin_tenants(NULL);
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'A missing user got organizations';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', u_super::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.wa_gateway_super_admin_tenants(u_super);
    RAISE EXCEPTION 'authenticated can call wa_gateway_super_admin_tenants';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  RAISE NOTICE 'wa_gateway_super_admin_tenants: all checks passed';
END
$test$;
ROLLBACK;
