-- SECURITY DEFINER tenant/role helpers are not executable by anon.
BEGIN;
CREATE TEMP TABLE tenant_rls_helper_grant_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO tenant_rls_helper_grant_results
SELECT 'anon cannot execute has_role',
  NOT has_function_privilege(
    'anon',
    'public.has_role(uuid, public.app_role)',
    'EXECUTE'
  );

INSERT INTO tenant_rls_helper_grant_results
SELECT 'anon cannot execute is_super_admin',
  NOT has_function_privilege('anon', 'public.is_super_admin(uuid)', 'EXECUTE');

INSERT INTO tenant_rls_helper_grant_results
SELECT 'anon cannot execute user_owns_agency',
  NOT has_function_privilege(
    'anon',
    'public.user_owns_agency(uuid, uuid)',
    'EXECUTE'
  );

INSERT INTO tenant_rls_helper_grant_results
SELECT 'anon cannot execute user_has_cross_tenant_agency_access',
  NOT has_function_privilege(
    'anon',
    'public.user_has_cross_tenant_agency_access(uuid, uuid)',
    'EXECUTE'
  );

INSERT INTO tenant_rls_helper_grant_results
SELECT 'authenticated can execute has_role',
  has_function_privilege(
    'authenticated',
    'public.has_role(uuid, public.app_role)',
    'EXECUTE'
  );

DO $test$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM tenant_rls_helper_grant_results WHERE NOT passed;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'tenant_rls_helper_grants: % failing check(s)', v_fail;
  END IF;
END;
$test$;

ROLLBACK;