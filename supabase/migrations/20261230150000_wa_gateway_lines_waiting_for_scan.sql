-- Carmen opens a WhatsApp line for an org and hands out its scan link, without the gateway
-- screen: a new gateway number and its AIOS line are created together, the line stays off
-- until the number is scanned, and it turns on by itself when the gateway reports it connected.
-- Keys never leave the database. The three functions callers use are service role only and do
-- not check who asks: the caller (manage-manus-wa) first verifies it may manage p_tenant_id.

-- The gateway user that owns the numbers AIOS opens. It has no login, email or org, so no
-- sign-in is ever linked to it: people reach these numbers only through their AIOS level.
CREATE OR REPLACE FUNCTION public.wa_gateway_aios_owner()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_id integer;
BEGIN
  INSERT INTO wa_gateway.users ("openId", "name", "loginMethod")
    VALUES ('aios-lines', 'AIOS', 'aios')
    ON CONFLICT ("openId") DO NOTHING;
  SELECT id INTO STRICT v_id FROM wa_gateway.users WHERE "openId" = 'aios-lines';
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_aios_owner() FROM PUBLIC, anon, authenticated, service_role;

-- Opens a number on the gateway and its line in the org, off until it is scanned. Asking
-- again with the name of a line still waiting for its scan returns that line.
CREATE OR REPLACE FUNCTION public.wa_gateway_open_line(
  p_tenant_id uuid,
  p_name text,
  p_webhook_url text,
  p_gateway_url text,
  p_country_code text DEFAULT '972'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_name text := left(btrim(coalesce(p_name, '')), 128);
  v_instance_id text := replace(gen_random_uuid()::text, '-', '');
  v_key text := 'wgk_' || replace(gen_random_uuid()::text, '-', '');
  v_secret text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_line_id uuid;
  v_waiting record;
BEGIN
  IF v_name = '' THEN
    RAISE EXCEPTION 'a line needs a name';
  END IF;
  IF p_webhook_url IS NULL OR p_webhook_url !~ '^https://[^/]+/functions/v1/manus-wa-webhook$' THEN
    RAISE EXCEPTION 'webhook url must be https://<host>/functions/v1/manus-wa-webhook';
  END IF;
  IF p_gateway_url IS NULL OR p_gateway_url !~ '^https://[A-Za-z0-9.-]+$' THEN
    RAISE EXCEPTION 'gateway url must be https://<host>, with no port or credentials';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = p_tenant_id) THEN
    RAISE EXCEPTION 'no tenant %', p_tenant_id;
  END IF;

  -- Two requests for the same line at once must not open two numbers.
  PERFORM pg_advisory_xact_lock(hashtext('wa_gateway_open_line:' || p_tenant_id || ':' || v_name));
  SELECT line.id, number.id AS instance_id INTO v_waiting
    FROM public.tenant_integrations line
    JOIN wa_gateway.instances number
      ON number.id = line.settings->>'instance_id'
     AND number.tenant_id = line.tenant_id
     AND number."apiKey" = line.api_key
    WHERE line.tenant_id = p_tenant_id
      AND line.integration_type = 'manus_wa'
      AND line.display_name = v_name
      AND line.settings->>'waiting_for_scan' = 'true'
    ORDER BY line.created_at DESC
    LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('integration_id', v_waiting.id, 'instance_id', v_waiting.instance_id, 'existing', true);
  END IF;

  INSERT INTO wa_gateway.instances
    (id, "userId", name, status, "apiKey", "webhookUrl", "webhookSecret", tenant_id)
  VALUES (v_instance_id, public.wa_gateway_aios_owner(), v_name, 'DISCONNECTED', v_key,
    p_webhook_url, v_secret, p_tenant_id);

  INSERT INTO public.tenant_integrations
    (tenant_id, integration_type, display_name, api_key, is_active, settings)
  VALUES (p_tenant_id, 'manus_wa', v_name, v_key, false, jsonb_build_object(
    'instance_id', v_instance_id,
    'gateway_url', p_gateway_url,
    'webhook_secret', v_secret,
    'country_code', coalesce(nullif(regexp_replace(coalesce(p_country_code, ''), '\D', '', 'g'), ''), '972'),
    'status', 'DISCONNECTED',
    'created_by_carmen', true,
    'waiting_for_scan', true))
  RETURNING id INTO v_line_id;

  RETURN jsonb_build_object('integration_id', v_line_id, 'instance_id', v_instance_id, 'existing', false);
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_open_line(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_open_line(uuid, text, text, text, text) TO service_role;

-- A scan link's token for an org's own line. The line must hold its number's key and org;
-- a number that is connected gets no token, since there is nothing to scan.
CREATE OR REPLACE FUNCTION public.wa_gateway_line_scan_token(
  p_tenant_id uuid,
  p_integration_id uuid,
  p_ttl_hours integer DEFAULT 24
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_number record;
  v_token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_expires timestamptz;
BEGIN
  -- 24 hours is the longest link the gateway's own screen gives.
  IF p_ttl_hours IS NULL OR p_ttl_hours NOT BETWEEN 1 AND 24 THEN
    RAISE EXCEPTION 'a scan link lives 1 to 24 hours';
  END IF;
  SELECT number.id, number.status, number."phoneNumber" AS phone INTO v_number
    FROM public.tenant_integrations line
    JOIN wa_gateway.instances number
      ON number.id = line.settings->>'instance_id'
     AND number.tenant_id = line.tenant_id
     AND number."apiKey" = line.api_key
    WHERE line.id = p_integration_id
      AND line.tenant_id = p_tenant_id
      AND line.integration_type = 'manus_wa';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'no_number');
  END IF;
  IF v_number.status = 'CONNECTED' THEN
    RETURN jsonb_build_object('result', 'connected', 'phone_number', v_number.phone);
  END IF;

  v_expires := now() + make_interval(hours => p_ttl_hours);
  INSERT INTO wa_gateway.qr_share_tokens ("instanceId", token, "expiresAt", tenant_id)
    VALUES (v_number.id, v_token, v_expires, p_tenant_id);
  RETURN jsonb_build_object('result', 'token', 'token', v_token, 'expires_at', v_expires);
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_line_scan_token(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_line_scan_token(uuid, uuid, integer) TO service_role;

-- Turns on the line that waited for this number's scan, with the phone that scanned it.
CREATE OR REPLACE FUNCTION wa_gateway.instances_turn_on_waiting_line()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
-- A busy line row must not hold the gateway's update: give up after 2 seconds.
SET lock_timeout TO '2s'
AS $$
BEGIN
  UPDATE public.tenant_integrations line
    SET is_active = true,
        settings = (line.settings - 'waiting_for_scan') || jsonb_strip_nulls(jsonb_build_object(
          'status', 'CONNECTED',
          'phone_number', nullif(regexp_replace(coalesce(NEW."phoneNumber", ''), '\D', '', 'g'), '')))
    WHERE line.tenant_id = NEW.tenant_id
      AND line.integration_type = 'manus_wa'
      AND line.settings->>'instance_id' = NEW.id
      AND line.settings->>'waiting_for_scan' = 'true'
      AND line.api_key = NEW."apiKey";
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- The number is connected either way; its line stays off and the reason is logged.
  RAISE WARNING 'wa_gateway line of % was not turned on: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION wa_gateway.instances_turn_on_waiting_line() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS wa_gateway_instances_turn_on_waiting_line ON wa_gateway.instances;
CREATE TRIGGER wa_gateway_instances_turn_on_waiting_line
  AFTER UPDATE OF status ON wa_gateway.instances
  FOR EACH ROW
  WHEN (NEW.status = 'CONNECTED')
  EXECUTE FUNCTION wa_gateway.instances_turn_on_waiting_line();
