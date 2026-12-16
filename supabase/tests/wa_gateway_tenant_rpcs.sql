-- Grants and behaviour for wa_gateway tenant RPCs (service_role only).
BEGIN;
CREATE TEMP TABLE wa_gateway_tenant_rpc_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO wa_gateway_tenant_rpc_results
SELECT 'get_wa_gateway_tenant_for_auth_user is service_role only',
  NOT has_function_privilege('anon', 'public.get_wa_gateway_tenant_for_auth_user(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.get_wa_gateway_tenant_for_auth_user(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.get_wa_gateway_tenant_for_auth_user(uuid)', 'EXECUTE');

INSERT INTO wa_gateway_tenant_rpc_results
SELECT 'wa_gateway_client_belongs_to_tenant is service_role only',
  NOT has_function_privilege('anon', 'public.wa_gateway_client_belongs_to_tenant(uuid, uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wa_gateway_client_belongs_to_tenant(uuid, uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.wa_gateway_client_belongs_to_tenant(uuid, uuid)', 'EXECUTE');

DO $test$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM wa_gateway_tenant_rpc_results WHERE NOT passed;
  IF v_fail > 0 THEN
  RAISE EXCEPTION 'wa_gateway_tenant_rpcs: % failing check(s)', v_fail;
  END IF;
END
$test$;

ROLLBACK;