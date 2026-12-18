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

DO $behavior$
DECLARE
  tag text := left(gen_random_uuid()::text, 8);
  tenant_a uuid;
  tenant_b uuid;
  agency_a uuid;
  agency_b uuid;
  client_a uuid;
  client_b uuid;
  missing_tenant uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA wa gateway tenant A', 'qa-wa-gw-a-' || tag) RETURNING id INTO tenant_a;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA wa gateway tenant B', 'qa-wa-gw-b-' || tag) RETURNING id INTO tenant_b;
  INSERT INTO public.agencies (tenant_id, name)
    VALUES (tenant_a, 'QA agency A') RETURNING id INTO agency_a;
  INSERT INTO public.agencies (tenant_id, name)
    VALUES (tenant_b, 'QA agency B') RETURNING id INTO agency_b;
  INSERT INTO public.clients (tenant_id, agency_id, name)
    VALUES (tenant_a, agency_a, 'QA client A') RETURNING id INTO client_a;
  INSERT INTO public.clients (tenant_id, agency_id, name)
    VALUES (tenant_b, agency_b, 'QA client B') RETURNING id INTO client_b;

  INSERT INTO wa_gateway_tenant_rpc_results VALUES (
    'own client in own tenant returns true',
    public.wa_gateway_client_belongs_to_tenant(client_a, tenant_a)
  );
  INSERT INTO wa_gateway_tenant_rpc_results VALUES (
    'another tenant client returns false',
    NOT public.wa_gateway_client_belongs_to_tenant(client_a, tenant_b)
  );
  INSERT INTO wa_gateway_tenant_rpc_results VALUES (
    'nonexistent tenant returns false',
    NOT public.wa_gateway_client_belongs_to_tenant(client_a, missing_tenant)
  );
  INSERT INTO wa_gateway_tenant_rpc_results VALUES (
    'null tenant returns false',
    public.wa_gateway_client_belongs_to_tenant(client_a, NULL) = false
  );
  INSERT INTO wa_gateway_tenant_rpc_results VALUES (
    'null client returns false',
    public.wa_gateway_client_belongs_to_tenant(NULL, tenant_a) = false
  );
END
$behavior$;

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