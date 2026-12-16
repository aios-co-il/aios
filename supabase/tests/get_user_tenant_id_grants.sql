-- get_user_tenant_id must not be callable by anon; authenticated and service_role only.
BEGIN;
CREATE TEMP TABLE get_user_tenant_id_grant_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO get_user_tenant_id_grant_results
SELECT 'anon cannot execute get_user_tenant_id',
  NOT has_function_privilege('anon', 'public.get_user_tenant_id(uuid)', 'EXECUTE');

INSERT INTO get_user_tenant_id_grant_results
SELECT 'authenticated can execute get_user_tenant_id',
  has_function_privilege('authenticated', 'public.get_user_tenant_id(uuid)', 'EXECUTE');

INSERT INTO get_user_tenant_id_grant_results
SELECT 'service_role can execute get_user_tenant_id',
  has_function_privilege('service_role', 'public.get_user_tenant_id(uuid)', 'EXECUTE');

INSERT INTO get_user_tenant_id_grant_results
SELECT 'public cannot execute get_user_tenant_id',
  NOT has_function_privilege('PUBLIC', 'public.get_user_tenant_id(uuid)', 'EXECUTE');

DO $test$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM get_user_tenant_id_grant_results WHERE NOT passed;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'get_user_tenant_id_grants: % failing check(s)', v_fail;
  END IF;
END
$test$;

ROLLBACK;