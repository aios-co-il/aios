-- Cut-over of a manus_wa line to the AIOS gateway and back (service_role only).
BEGIN;
CREATE TEMP TABLE wa_gateway_cutover_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO wa_gateway_cutover_results
SELECT 'cut-over and roll-back are service_role only',
  NOT has_function_privilege('anon', 'public.wa_gateway_cut_over_line(uuid, text, text, text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wa_gateway_cut_over_line(uuid, text, text, text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.wa_gateway_cut_over_line(uuid, text, text, text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wa_gateway_roll_back_line(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.wa_gateway_roll_back_line(uuid)', 'EXECUTE');

DO $behavior$
DECLARE
  tag text := left(gen_random_uuid()::text, 8);
  hook constant text := 'https://api.example.test/functions/v1/manus-wa-webhook';
  v_tenant uuid;
  line_id uuid;
  owner_id integer;
  line_row public.tenant_integrations%ROWTYPE;
  number_row wa_gateway.instances%ROWTYPE;
  refused boolean;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA cutover tenant', 'qa-cutover-' || tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, api_key, is_active, settings)
    VALUES (v_tenant, 'manus_wa', 'old-key-' || tag, true, jsonb_build_object(
      'instance_id', 'manus-' || tag, 'phone_number', '972500000001', 'webhook_secret', 'secret-' || tag))
    RETURNING id INTO line_id;
  INSERT INTO wa_gateway.users ("openId") VALUES ('qa-cutover-' || tag) RETURNING id INTO owner_id;
  INSERT INTO wa_gateway.instances (id, "userId", name, "phoneNumber", status, "apiKey")
    VALUES ('gw-other-' || tag, owner_id, 'other', '972500000009', 'CONNECTED', 'wgk_other_' || tag),
           ('gw-off-' || tag, owner_id, 'off', '972500000001', 'DISCONNECTED', 'wgk_off_' || tag),
           ('gw-' || tag, owner_id, 'line', '+972 50-000-0001', 'CONNECTED', 'wgk_new_' || tag);
  INSERT INTO wa_gateway.instances (id, "userId", name, "phoneNumber", status, "apiKey", "webhookUrl")
    VALUES ('gw-busy-' || tag, owner_id, 'busy', '972500000001', 'CONNECTED', 'wgk_busy_' || tag, hook);

  BEGIN
    PERFORM public.wa_gateway_cut_over_line(line_id, 'gw-busy-' || tag, hook);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_cutover_results VALUES ('a number that already serves a line is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_cut_over_line(line_id, 'gw-' || tag, hook, 'https://wa-gateway-eta.vercel.app:444');
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_cutover_results VALUES ('a gateway url with a port is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_cut_over_line(line_id, 'gw-off-' || tag, hook);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_cutover_results VALUES ('a number that is not connected is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_cut_over_line(line_id, 'gw-other-' || tag, hook);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_cutover_results VALUES ('another phone''s number is refused', refused);

  BEGIN
    PERFORM public.wa_gateway_cut_over_line(line_id, 'gw-' || tag, 'https://evil.test/hook');
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_cutover_results VALUES ('a webhook other than manus-wa-webhook is refused', refused);

  SELECT * INTO line_row FROM public.tenant_integrations WHERE id = line_id;
  INSERT INTO wa_gateway_cutover_results VALUES ('a refused cut-over leaves the line as it was',
    line_row.api_key = 'old-key-' || tag AND line_row.settings->>'gateway_url' IS NULL);

  PERFORM public.wa_gateway_cut_over_line(line_id, 'gw-' || tag, hook);
  SELECT * INTO line_row FROM public.tenant_integrations WHERE id = line_id;
  SELECT * INTO number_row FROM wa_gateway.instances WHERE id = 'gw-' || tag;
  INSERT INTO wa_gateway_cutover_results VALUES ('the line takes the gateway number',
    line_row.api_key = 'wgk_new_' || tag
    AND line_row.settings->>'instance_id' = 'gw-' || tag
    AND line_row.settings->>'gateway_url' = 'https://wa-gateway-eta.vercel.app'
    AND line_row.settings->>'webhook_secret' = 'secret-' || tag);
  INSERT INTO wa_gateway_cutover_results VALUES ('the number sends events with the line''s secret',
    number_row."webhookUrl" = hook AND number_row."webhookSecret" = 'secret-' || tag);

  BEGIN
    PERFORM public.wa_gateway_cut_over_line(line_id, 'gw-' || tag, hook);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_cutover_results VALUES ('a line already on a gateway is refused', refused);

  PERFORM public.wa_gateway_roll_back_line(line_id);
  SELECT * INTO line_row FROM public.tenant_integrations WHERE id = line_id;
  SELECT * INTO number_row FROM wa_gateway.instances WHERE id = 'gw-' || tag;
  INSERT INTO wa_gateway_cutover_results VALUES ('roll-back restores the line and stops the number',
    line_row.api_key = 'old-key-' || tag
    AND line_row.settings->>'instance_id' = 'manus-' || tag
    AND line_row.settings->>'gateway_url' IS NULL
    AND number_row."webhookUrl" IS NULL);

  BEGIN
    PERFORM public.wa_gateway_roll_back_line(line_id);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_cutover_results VALUES ('a second roll-back is refused', refused);
END
$behavior$;

DO $test$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM wa_gateway_cutover_results WHERE passed IS NOT TRUE;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'wa_gateway_line_cutover: % failing check(s)', v_fail;
  END IF;
END
$test$;

ROLLBACK;
