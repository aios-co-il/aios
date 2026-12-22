-- A number that connects on the gateway under an org becomes that org's line by itself.
BEGIN;
CREATE TEMP TABLE wa_gateway_auto_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO wa_gateway_auto_results
SELECT 'auto attach functions are service_role only',
  NOT has_function_privilege('anon', 'public.wa_gateway_auto_attach(text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wa_gateway_auto_attach(text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wa_gateway_line_endpoints()', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.wa_gateway_auto_attach(text)', 'EXECUTE');

DO $behavior$
DECLARE
  tag text := left(gen_random_uuid()::text, 8);
  v_tenant uuid;
  v_other uuid;
  v_named uuid;
  v_named_early uuid;
  v_back uuid;
  owner_id integer;
  ends record;
  line_row public.tenant_integrations%ROWTYPE;
  number_row wa_gateway.instances%ROWTYPE;
BEGIN
  DELETE FROM vault.secrets WHERE name IN ('project_url', 'wa_gateway_url');
  PERFORM vault.create_secret('https://api.example.test/', 'project_url');

  INSERT INTO public.tenants (name, slug)
    VALUES ('QA auto attach', 'qa-auto-' || tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA auto other', 'qa-auto-other-' || tag) RETURNING id INTO v_other;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA auto no secret', 'qa-auto-nosecret-' || tag) RETURNING id INTO v_named_early;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA auto rolled back', 'qa-auto-back-' || tag) RETURNING id INTO v_back;
  INSERT INTO wa_gateway.users ("openId") VALUES ('qa-auto-' || tag) RETURNING id INTO owner_id;

  -- A line that already runs on this gateway names its URL.
  INSERT INTO wa_gateway.instances (id, "userId", name, "phoneNumber", status, "apiKey", tenant_id, "webhookUrl")
    VALUES ('gw-old-' || tag, owner_id, 'old', '972500000010', 'CONNECTED', 'wgk_old_' || tag, v_other,
            'https://api.example.test/functions/v1/manus-wa-webhook');
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, api_key, is_active, settings)
    VALUES (v_other, 'manus_wa', 'wgk_old_' || tag, true, jsonb_build_object(
      'instance_id', 'gw-old-' || tag, 'gateway_url', 'https://wa-gateway-eta.vercel.app'));

  -- Without the operator's gateway secret, an org's line settings do not supply one.
  SELECT * INTO ends FROM public.wa_gateway_line_endpoints();
  INSERT INTO wa_gateway_auto_results VALUES ('an org''s line settings never choose the gateway url',
    ends.gateway_url IS NULL
    AND ends.webhook_url = 'https://api.example.test/functions/v1/manus-wa-webhook');
  INSERT INTO wa_gateway.instances (id, "userId", name, status, "apiKey", tenant_id)
    VALUES ('gw-nosecret-' || tag, owner_id, 'no secret', 'QR_READY', 'wgk_nosecret_' || tag, v_named_early);
  UPDATE wa_gateway.instances SET status = 'CONNECTED', "phoneNumber" = '972500000015'
    WHERE id = 'gw-nosecret-' || tag;
  INSERT INTO wa_gateway_auto_results
  SELECT 'with no gateway secret the number stays connected and unattached',
    status = 'CONNECTED' AND "webhookUrl" IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.tenant_integrations WHERE settings->>'instance_id' = 'gw-nosecret-' || tag)
    FROM wa_gateway.instances WHERE id = 'gw-nosecret-' || tag;

  PERFORM vault.create_secret('https://gw.example.test/', 'wa_gateway_url');
  SELECT * INTO ends FROM public.wa_gateway_line_endpoints();

  -- No org: stays as it is.
  INSERT INTO wa_gateway.instances (id, "userId", name, "phoneNumber", status, "apiKey")
    VALUES ('gw-free-' || tag, owner_id, 'free', '972500000011', 'CONNECTED', 'wgk_free_' || tag);
  INSERT INTO wa_gateway_auto_results
  SELECT 'a connected number with no org gets no line',
    NOT EXISTS (SELECT 1 FROM public.tenant_integrations WHERE settings->>'instance_id' = 'gw-free-' || tag)
    AND (SELECT "webhookUrl" FROM wa_gateway.instances WHERE id = 'gw-free-' || tag) IS NULL;

  -- Created under the org, waiting for its QR: nothing yet.
  INSERT INTO wa_gateway.instances (id, "userId", name, status, "apiKey", tenant_id)
    VALUES ('gw-new-' || tag, owner_id, 'client line', 'QR_READY', 'wgk_new_' || tag, v_tenant);
  INSERT INTO wa_gateway_auto_results
  SELECT 'a number that is not connected yet gets no line',
    NOT EXISTS (SELECT 1 FROM public.tenant_integrations WHERE settings->>'instance_id' = 'gw-new-' || tag);

  -- Scanned: the gateway marks it connected with its phone.
  UPDATE wa_gateway.instances SET status = 'CONNECTED', "phoneNumber" = '972500000012'
    WHERE id = 'gw-new-' || tag;
  SELECT * INTO line_row FROM public.tenant_integrations WHERE settings->>'instance_id' = 'gw-new-' || tag;
  SELECT * INTO number_row FROM wa_gateway.instances WHERE id = 'gw-new-' || tag;
  INSERT INTO wa_gateway_auto_results VALUES ('the connected number becomes a line of its own org only',
    line_row.tenant_id = v_tenant
    AND line_row.integration_type = 'manus_wa'
    AND line_row.api_key = 'wgk_new_' || tag
    AND line_row.settings->>'gateway_url' = 'https://gw.example.test'
    AND line_row.settings->>'phone_number' = '972500000012');
  INSERT INTO wa_gateway_auto_results VALUES ('the number sends its events to the org''s webhook',
    number_row."webhookUrl" = 'https://api.example.test/functions/v1/manus-wa-webhook'
    AND number_row."webhookSecret" = line_row.settings->>'webhook_secret'
    AND number_row.tenant_id = v_tenant);

  -- Reconnecting later adds no second line.
  UPDATE wa_gateway.instances SET status = 'DISCONNECTED' WHERE id = 'gw-new-' || tag;
  UPDATE wa_gateway.instances SET status = 'CONNECTED' WHERE id = 'gw-new-' || tag;
  INSERT INTO wa_gateway_auto_results
  SELECT 'a reconnect adds no second line',
    count(*) = 1 FROM public.tenant_integrations WHERE settings->>'instance_id' = 'gw-new-' || tag;

  -- A number a line already names, with no webhook (moved by hand): left to that line.
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA auto named', 'qa-auto-named-' || tag) RETURNING id INTO v_named;
  INSERT INTO wa_gateway.instances (id, "userId", name, status, "apiKey", tenant_id)
    VALUES ('gw-named-' || tag, owner_id, 'named', 'QR_READY', 'wgk_named_' || tag, v_named);
  INSERT INTO public.tenant_integrations (tenant_id, integration_type, api_key, is_active, settings)
    VALUES (v_named, 'manus_wa', 'k', true, jsonb_build_object('instance_id', 'gw-named-' || tag));
  UPDATE wa_gateway.instances SET status = 'CONNECTED', "phoneNumber" = '972500000013'
    WHERE id = 'gw-named-' || tag;
  INSERT INTO wa_gateway_auto_results
  SELECT 'a number a line already names gets no second line',
    count(*) = 1 FROM public.tenant_integrations WHERE settings->>'instance_id' = 'gw-named-' || tag;

  -- A second number of an org that already has its line: the attach is refused, the
  -- gateway's update still goes through, and the number stays unattached.
  INSERT INTO wa_gateway.instances (id, "userId", name, status, "apiKey", tenant_id)
    VALUES ('gw-second-' || tag, owner_id, 'second', 'QR_READY', 'wgk_second_' || tag, v_tenant);
  UPDATE wa_gateway.instances SET status = 'CONNECTED', "phoneNumber" = '972500000014'
    WHERE id = 'gw-second-' || tag;
  INSERT INTO wa_gateway_auto_results
  SELECT 'a refused attach leaves the number connected and unattached',
    status = 'CONNECTED' AND "webhookUrl" IS NULL
    FROM wa_gateway.instances WHERE id = 'gw-second-' || tag;

  -- A number an operator cut over and then rolled back is not attached again by itself.
  INSERT INTO wa_gateway.instances (id, "userId", name, status, "apiKey", tenant_id)
    VALUES ('gw-back-' || tag, owner_id, 'rolled back', 'QR_READY', 'wgk_back_' || tag, v_back);
  INSERT INTO wa_gateway.cutover_backup (integration_id, old_settings, new_instance_id)
    VALUES (gen_random_uuid(), '{}'::jsonb, 'gw-back-' || tag);
  UPDATE wa_gateway.instances SET status = 'CONNECTED', "phoneNumber" = '972500000016'
    WHERE id = 'gw-back-' || tag;
  INSERT INTO wa_gateway_auto_results
  SELECT 'a rolled-back number gets no line by itself',
    NOT EXISTS (SELECT 1 FROM public.tenant_integrations WHERE settings->>'instance_id' = 'gw-back-' || tag)
    AND (SELECT "webhookUrl" FROM wa_gateway.instances WHERE id = 'gw-back-' || tag) IS NULL;
END
$behavior$;

DO $test$
DECLARE
  v_fail integer;
BEGIN
  SELECT count(*) INTO v_fail FROM wa_gateway_auto_results WHERE passed IS NOT TRUE;
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'wa_gateway_auto_attach: % failing check(s): %', v_fail,
      (SELECT string_agg(test, '; ') FROM wa_gateway_auto_results WHERE passed IS NOT TRUE);
  END IF;
END
$test$;

ROLLBACK;
