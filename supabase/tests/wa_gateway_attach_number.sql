-- Attaching a free gateway number to an org as a new manus_wa line (service_role only).
BEGIN;
CREATE TEMP TABLE wa_gateway_attach_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO wa_gateway_attach_results
SELECT 'attach is service_role only',
  NOT has_function_privilege('anon', 'public.wa_gateway_attach_number(uuid, text, text, text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wa_gateway_attach_number(uuid, text, text, text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.wa_gateway_attach_number(uuid, text, text, text)', 'EXECUTE');

DO $behavior$
DECLARE
  tag text := left(gen_random_uuid()::text, 8);
  hook constant text := 'https://api.example.test/functions/v1/manus-wa-webhook';
  gw constant text := 'https://wa-gateway-eta.vercel.app';
  v_tenant uuid;
  v_other uuid;
  owner_id integer;
  result jsonb;
  line_row public.tenant_integrations%ROWTYPE;
  number_row wa_gateway.instances%ROWTYPE;
  refused boolean;
  lines_before integer;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA attach tenant', 'qa-attach-' || tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA attach other', 'qa-attach-other-' || tag) RETURNING id INTO v_other;
  INSERT INTO wa_gateway.users ("openId") VALUES ('qa-attach-' || tag) RETURNING id INTO owner_id;
  INSERT INTO wa_gateway.instances (id, "userId", name, "phoneNumber", status, "apiKey")
    VALUES ('gw-' || tag, owner_id, 'client line', '+972 50-000-0002', 'CONNECTED', 'wgk_new_' || tag),
           ('gw-off-' || tag, owner_id, 'off', '972500000003', 'DISCONNECTED', 'wgk_off_' || tag),
           ('gw-named-' || tag, owner_id, 'named', '972500000004', 'CONNECTED', 'wgk_named_' || tag);
  INSERT INTO wa_gateway.instances (id, "userId", name, "phoneNumber", status, "apiKey", "webhookUrl")
    VALUES ('gw-busy-' || tag, owner_id, 'busy', '972500000005', 'CONNECTED', 'wgk_busy_' || tag, hook);
  INSERT INTO wa_gateway.instances (id, "userId", name, "phoneNumber", status, "apiKey", tenant_id)
    VALUES ('gw-theirs-' || tag, owner_id, 'theirs', '972500000006', 'CONNECTED', 'wgk_theirs_' || tag, v_other);
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, api_key, is_active, settings)
    VALUES (v_other, 'manus_wa', 'k', true, jsonb_build_object('instance_id', 'gw-named-' || tag));

  SELECT count(*) INTO lines_before FROM public.tenant_integrations WHERE tenant_id = v_tenant;

  BEGIN
    PERFORM public.wa_gateway_attach_number(v_tenant, 'gw-busy-' || tag, hook, gw);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_attach_results VALUES ('a number that already sends events is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_attach_number(v_tenant, 'gw-named-' || tag, hook, gw);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_attach_results VALUES ('a number another line names is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_attach_number(v_tenant, 'gw-theirs-' || tag, hook, gw);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_attach_results VALUES ('a number bound to another org is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_attach_number(v_tenant, 'gw-off-' || tag, hook, gw);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_attach_results VALUES ('a number that is not connected is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_attach_number(v_tenant, 'gw-' || tag, 'https://evil.test/hook', gw);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_attach_results VALUES ('a webhook other than manus-wa-webhook is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_attach_number(v_tenant, 'gw-' || tag, hook, 'https://wa-gateway-eta.vercel.app:444');
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_attach_results VALUES ('a gateway url with a port is refused', refused);

  INSERT INTO wa_gateway_attach_results
  SELECT 'refused attaches add no line',
    count(*) = lines_before FROM public.tenant_integrations WHERE tenant_id = v_tenant;

  result := public.wa_gateway_attach_number(v_tenant, 'gw-' || tag, hook, gw);
  SELECT * INTO line_row FROM public.tenant_integrations WHERE id = (result->>'integration_id')::uuid;
  SELECT * INTO number_row FROM wa_gateway.instances WHERE id = 'gw-' || tag;
  INSERT INTO wa_gateway_attach_results VALUES ('the org gets a line on the number',
    line_row.tenant_id = v_tenant
    AND line_row.integration_type = 'manus_wa'
    AND line_row.is_active
    AND line_row.api_key = 'wgk_new_' || tag
    AND line_row.settings->>'instance_id' = 'gw-' || tag
    AND line_row.settings->>'gateway_url' = 'https://wa-gateway-eta.vercel.app'
    AND line_row.settings->>'phone_number' = '972500000002'
    AND length(line_row.settings->>'webhook_secret') = 64);
  INSERT INTO wa_gateway_attach_results VALUES ('the number sends events with the line''s secret to the org',
    number_row."webhookUrl" = hook
    AND number_row."webhookSecret" = line_row.settings->>'webhook_secret'
    AND number_row.tenant_id = v_tenant);

  BEGIN
    PERFORM public.wa_gateway_attach_number(v_tenant, 'gw-' || tag, hook, gw);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_attach_results VALUES ('a second attach is refused', refused);
END
$behavior$;

DO $test$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM wa_gateway_attach_results WHERE passed IS NOT TRUE;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'wa_gateway_attach_number: % failing check(s)', v_fail;
  END IF;
END
$test$;

ROLLBACK;
