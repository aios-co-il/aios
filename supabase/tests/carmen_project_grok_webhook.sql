-- Per-project Grok Bot webhooks (20261216180000_project_route_grok_bot): Vault secrets, column grants.
BEGIN;
DO $test$
DECLARE
  v_tenant uuid;
  v_owner uuid;
  v_route uuid;
  v_secret uuid;
BEGIN
  SELECT id INTO v_tenant FROM public.tenants ORDER BY id LIMIT 1;
  SELECT id INTO v_owner FROM auth.users ORDER BY id LIMIT 1;
  IF v_tenant IS NULL OR v_owner IS NULL THEN
    RAISE EXCEPTION 'Requires tenant and user';
  END IF;

  INSERT INTO public.carmen_project_routes (
    tenant_id, owner_user_id, trigger_word, label, cloud_session_id,
    grok_webhook_url, grok_webhook_auth
  )
  VALUES (
    v_tenant, v_owner, 'QAGROK', 'QA Grok', 'session_qagrok0001',
    'https://api2.cursor.sh/automations/webhook/00000000-0000-4000-8000-000000000099',
    'bearer'
  )
  RETURNING id INTO v_route;

  PERFORM public.carmen_project_route_grok_secret_set(v_route, 'qa-grok-secret-1234');
  SELECT grok_webhook_secret_id INTO v_secret
    FROM public.carmen_project_routes WHERE id = v_route;
  IF public.carmen_project_route_grok_secret_get(v_route) <> 'qa-grok-secret-1234' THEN
    RAISE EXCEPTION 'vault get must return the stored secret';
  END IF;
  IF (SELECT grok_webhook_secret_last4 FROM public.carmen_project_routes WHERE id = v_route) <> '1234' THEN
    RAISE EXCEPTION 'last4 must follow the secret';
  END IF;

  IF has_column_privilege('authenticated', 'public.carmen_project_routes', 'grok_webhook_secret_id', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated must not read grok_webhook_secret_id';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.carmen_project_routes', 'grok_webhook_secret_last4', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated must read grok_webhook_secret_last4';
  END IF;
  IF has_function_privilege('authenticated', 'public.carmen_project_route_grok_secret_get(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated must not call grok secret get';
  END IF;

  DELETE FROM public.carmen_project_routes WHERE id = v_route;
  IF EXISTS (SELECT 1 FROM vault.secrets WHERE id = v_secret) THEN
    RAISE EXCEPTION 'delete route must drop Vault secret';
  END IF;
END
$test$;
ROLLBACK;