-- Carmen opens a line: off until its number is scanned, on by itself afterwards, in its org only.
BEGIN;
CREATE TEMP TABLE wa_gateway_open_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO wa_gateway_open_results
SELECT 'only the service role runs ' || fn,
  NOT has_function_privilege('anon', fn, 'EXECUTE')
  AND NOT has_function_privilege('authenticated', fn, 'EXECUTE')
  AND has_function_privilege('service_role', fn, 'EXECUTE')
FROM unnest(ARRAY[
  'public.wa_gateway_open_line(uuid, text, text, text, text)',
  'public.wa_gateway_line_scan_token(uuid, uuid, integer)'
]) AS fn;

DO $behavior$
DECLARE
  hook text := 'https://api.example.test/functions/v1/manus-wa-webhook';
  gw text := 'https://gw.example.test';
  tag text := left(gen_random_uuid()::text, 8);
  v_tenant uuid;
  v_other uuid;
  opened jsonb;
  again jsonb;
  elsewhere jsonb;
  scan jsonb;
  v_line_id uuid;
  line_row public.tenant_integrations%ROWTYPE;
  number_row wa_gateway.instances%ROWTYPE;
  refused boolean;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA open line', 'qa-open-' || tag) RETURNING id INTO v_tenant;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA open other', 'qa-open-other-' || tag) RETURNING id INTO v_other;

  opened := public.wa_gateway_open_line(v_tenant, ' Client ', hook, gw, '+972');
  v_line_id := (opened->>'integration_id')::uuid;
  SELECT * INTO line_row FROM public.tenant_integrations WHERE id = v_line_id;
  SELECT * INTO number_row FROM wa_gateway.instances WHERE id = opened->>'instance_id';
  INSERT INTO wa_gateway_open_results VALUES
    ('the new line is in the org and off',
      line_row.tenant_id = v_tenant AND NOT line_row.is_active AND line_row.display_name = 'Client'
      AND line_row.settings->>'gateway_url' = gw AND line_row.settings->>'country_code' = '972'),
    ('its number is in the same org with the line''s key and secret',
      number_row.tenant_id = v_tenant AND number_row."apiKey" = line_row.api_key
      AND number_row."webhookSecret" = line_row.settings->>'webhook_secret' AND number_row."webhookUrl" = hook),
    ('its gateway owner has no login, email or org',
      EXISTS (SELECT 1 FROM wa_gateway.users WHERE id = number_row."userId"
        AND "authUserId" IS NULL AND email IS NULL AND tenant_id IS NULL)),
    ('the answer holds no key', opened::text NOT LIKE '%wgk_%');

  again := public.wa_gateway_open_line(v_tenant, 'Client', hook, gw);
  elsewhere := public.wa_gateway_open_line(v_other, 'Client', hook, gw);
  INSERT INTO wa_gateway_open_results VALUES
    ('asking again returns the line that waits',
      again->>'integration_id' = v_line_id::text AND (again->>'existing')::boolean),
    ('another org with the same name gets its own line',
      elsewhere->>'integration_id' <> v_line_id::text AND NOT (elsewhere->>'existing')::boolean);

  scan := public.wa_gateway_line_scan_token(v_tenant, v_line_id);
  INSERT INTO wa_gateway_open_results VALUES
    ('a scan token is stored for the number and its org, for a day',
      EXISTS (SELECT 1 FROM wa_gateway.qr_share_tokens
        WHERE token = scan->>'token' AND "instanceId" = number_row.id AND tenant_id = v_tenant
          AND "usedAt" IS NULL AND "expiresAt" = now() + interval '24 hours')),
    ('another org gets no token for this line',
      public.wa_gateway_line_scan_token(v_other, v_line_id) = '{"result": "no_number"}'::jsonb);

  -- A line that names a number without holding its key gets no token.
  UPDATE public.tenant_integrations SET api_key = 'forged' WHERE id = v_line_id;
  INSERT INTO wa_gateway_open_results VALUES ('a line without its number''s key gets no token',
    public.wa_gateway_line_scan_token(v_tenant, v_line_id) = '{"result": "no_number"}'::jsonb);
  UPDATE wa_gateway.instances SET status = 'CONNECTED' WHERE id = number_row.id;
  INSERT INTO wa_gateway_open_results
  SELECT 'a line without its number''s key is not turned on', NOT is_active
    FROM public.tenant_integrations WHERE id = v_line_id;
  UPDATE wa_gateway.instances SET status = 'DISCONNECTED' WHERE id = number_row.id;
  UPDATE public.tenant_integrations SET api_key = number_row."apiKey" WHERE id = v_line_id;

  BEGIN
    PERFORM public.wa_gateway_line_scan_token(v_tenant, v_line_id, 48);
    refused := false;
  EXCEPTION WHEN raise_exception THEN refused := true;
  END;
  INSERT INTO wa_gateway_open_results VALUES ('a link longer than a day is refused', refused);

  -- Scanned: the gateway marks the number connected with its phone.
  UPDATE wa_gateway.instances SET status = 'CONNECTED', "phoneNumber" = '972500000021' WHERE id = number_row.id;
  SELECT * INTO line_row FROM public.tenant_integrations WHERE id = v_line_id;
  INSERT INTO wa_gateway_open_results VALUES
    ('the scan turns the line on with its phone',
      line_row.is_active AND line_row.settings->>'phone_number' = '972500000021'
      AND line_row.settings->>'status' = 'CONNECTED' AND NOT line_row.settings ? 'waiting_for_scan'),
    ('the scan opens no second line', 1 = (SELECT count(*) FROM public.tenant_integrations
      WHERE settings->>'instance_id' = number_row.id)),
    ('the other org''s waiting line stays off', EXISTS (SELECT 1 FROM public.tenant_integrations
      WHERE id = (elsewhere->>'integration_id')::uuid AND NOT is_active)),
    ('a connected number gets no token', public.wa_gateway_line_scan_token(v_tenant, v_line_id)
      = '{"result": "connected", "phone_number": "972500000021"}'::jsonb);

  -- Turned off by a person, then reconnected: stays off.
  UPDATE public.tenant_integrations SET is_active = false WHERE id = v_line_id;
  UPDATE wa_gateway.instances SET status = 'DISCONNECTED' WHERE id = number_row.id;
  UPDATE wa_gateway.instances SET status = 'CONNECTED' WHERE id = number_row.id;
  INSERT INTO wa_gateway_open_results
  SELECT 'a line a person turned off stays off when it reconnects', NOT is_active
    FROM public.tenant_integrations WHERE id = v_line_id;
END
$behavior$;

DO $test$
DECLARE
  v_failed text;
BEGIN
  SELECT string_agg(test, '; ') INTO v_failed FROM wa_gateway_open_results WHERE passed IS NOT TRUE;
  IF v_failed IS NOT NULL THEN
    RAISE EXCEPTION 'wa_gateway_open_line failed: %', v_failed;
  END IF;
END
$test$;

ROLLBACK;
