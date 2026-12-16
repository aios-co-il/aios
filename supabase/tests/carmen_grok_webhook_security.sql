-- Grok webhook security hardening (20261217010000): grants, Vault ownership, URL CHECK.
BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.qa_act(p_user uuid, p_role text DEFAULT 'authenticated')
RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('role', 'none', true);
  PERFORM set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  PERFORM set_config('role', p_role, true);
END;
$$;

DO $test$
DECLARE
  v_tenant uuid;
  v_user_a uuid;
  v_user_b uuid;
  v_route uuid;
  v_secret_a uuid;
  v_secret_b uuid;
BEGIN
  SELECT id INTO v_tenant FROM public.tenants ORDER BY id LIMIT 1;
  SELECT id INTO v_user_a FROM auth.users ORDER BY id LIMIT 1;
  SELECT id INTO v_user_b FROM auth.users WHERE id <> v_user_a ORDER BY id LIMIT 1;
  IF v_tenant IS NULL OR v_user_a IS NULL THEN
    RAISE EXCEPTION 'Requires tenant and user';
  END IF;

  INSERT INTO public.carmen_user_choices (tenant_id, user_id, brain_slug)
  VALUES (v_tenant, v_user_a, 'test-a')
  ON CONFLICT (tenant_id, user_id) DO NOTHING;
  IF v_user_b IS NOT NULL THEN
    INSERT INTO public.carmen_user_choices (tenant_id, user_id, brain_slug)
    VALUES (v_tenant, v_user_b, 'test-b')
    ON CONFLICT (tenant_id, user_id) DO NOTHING;
  END IF;

  PERFORM public.carmen_user_choices_grok_secret_set(
    v_tenant, v_user_a, 'owner-a-secret-1111'
  );
  IF v_user_b IS NOT NULL THEN
    PERFORM public.carmen_user_choices_grok_secret_set(
      v_tenant, v_user_b, 'owner-b-secret-2222'
    );
    SELECT grok_webhook_secret_id INTO v_secret_b
    FROM public.carmen_user_choices
    WHERE tenant_id = v_tenant AND user_id = v_user_b;
    PERFORM pg_temp.qa_act(v_user_a);
    BEGIN
      UPDATE public.carmen_user_choices
      SET grok_webhook_secret_id = v_secret_b
      WHERE tenant_id = v_tenant AND user_id = v_user_a;
      RAISE EXCEPTION 'authenticated UPDATE of secret_id must fail';
    EXCEPTION
      WHEN insufficient_privilege THEN
        NULL;
    END;
    PERFORM set_config('role', 'none', true);

    UPDATE public.carmen_user_choices
    SET grok_webhook_secret_id = v_secret_b
    WHERE tenant_id = v_tenant AND user_id = v_user_a;
    IF public.carmen_user_choices_grok_secret_get(v_tenant, v_user_a) IS NOT NULL THEN
      RAISE EXCEPTION 'get must not decrypt another user''s vault secret';
    END IF;
    PERFORM public.carmen_user_choices_grok_secret_set(
      v_tenant, v_user_a, 'owner-a-secret-1111'
    );
  END IF;

  IF has_column_privilege(
    'authenticated', 'public.carmen_user_choices', 'grok_webhook_secret_id', 'SELECT'
  ) THEN
    RAISE EXCEPTION 'authenticated must not SELECT grok_webhook_secret_id on user_choices';
  END IF;
  IF has_column_privilege(
    'authenticated', 'public.carmen_user_choices', 'grok_webhook_secret_id', 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'authenticated must not UPDATE grok_webhook_secret_id on user_choices';
  END IF;
  IF has_column_privilege(
    'authenticated', 'public.carmen_user_choices', 'grok_webhook_secret_last4', 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'authenticated must not UPDATE grok_webhook_secret_last4';
  END IF;

  INSERT INTO public.carmen_project_routes (
    tenant_id, owner_user_id, trigger_word, label, cloud_session_id,
    grok_webhook_url, grok_webhook_auth
  )
  VALUES (
    v_tenant, v_user_a, 'SECUR1', 'Sec route', 'session_secur10001',
    'https://api2.cursor.sh/automations/webhook/00000000-0000-4000-8000-000000000088',
    'bearer'
  )
  RETURNING id INTO v_route;

  BEGIN
    INSERT INTO public.carmen_project_routes (
      tenant_id, owner_user_id, trigger_word, label, cloud_session_id,
      grok_webhook_url, grok_webhook_auth
    )
    VALUES (
      v_tenant, v_user_a, 'BADVURL', 'Bad', 'session_badurl0001',
      'https://evil.example/automations/webhook/x', 'bearer'
    );
    RAISE EXCEPTION 'non-api2 URL must fail CHECK';
  EXCEPTION
    WHEN check_violation THEN
      NULL;
  END;

  PERFORM public.carmen_project_route_grok_secret_set(v_route, 'route-secret-9999');
  SELECT grok_webhook_secret_id INTO v_secret_a
  FROM public.carmen_project_routes WHERE id = v_route;

  UPDATE public.carmen_project_routes
  SET grok_webhook_secret_id = NULL
  WHERE id = v_route;
  IF EXISTS (SELECT 1 FROM vault.secrets WHERE id = v_secret_a) THEN
    RAISE EXCEPTION 'UPDATE clearing secret_id must delete orphan Vault row';
  END IF;

  DELETE FROM public.carmen_project_routes WHERE id = v_route;
END
$test$;
ROLLBACK;