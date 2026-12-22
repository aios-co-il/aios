-- Gives an org a gateway number that is connected but serves no line yet (a client's phone
-- scanned on the AIOS gateway before its org existed): a new manus_wa line in that org takes
-- the number's key, and the number sends its events to manus-wa-webhook with the line's new
-- secret. Keys stay inside the database. Service role only: the function does not check who
-- asks, so its caller must first verify that the requester may manage p_tenant_id. The
-- caller also names the gateway URL (from its configuration); there is no default.

CREATE OR REPLACE FUNCTION public.wa_gateway_attach_number(
  p_tenant_id uuid,
  p_instance_id text,
  p_webhook_url text,
  p_gateway_url text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_number wa_gateway.instances%ROWTYPE;
  v_phone text;
  v_secret text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_line_id uuid;
BEGIN
  IF p_webhook_url IS NULL OR p_webhook_url !~ '^https://[^/]+/functions/v1/manus-wa-webhook$' THEN
    RAISE EXCEPTION 'webhook url must be https://<host>/functions/v1/manus-wa-webhook';
  END IF;
  -- Host only: send-manus-wa-message refuses a port or credentials (lineGatewayUrl).
  IF p_gateway_url IS NULL OR p_gateway_url !~ '^https://[A-Za-z0-9.-]+$' THEN
    RAISE EXCEPTION 'gateway url must be https://<host>, with no port or credentials';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = p_tenant_id) THEN
    RAISE EXCEPTION 'no tenant %', p_tenant_id;
  END IF;
  SELECT * INTO v_number FROM wa_gateway.instances WHERE id = p_instance_id FOR UPDATE;
  IF NOT FOUND OR v_number.status <> 'CONNECTED' THEN
    RAISE EXCEPTION 'gateway number % is not connected', p_instance_id;
  END IF;
  v_phone := regexp_replace(coalesce(v_number."phoneNumber", ''), '\D', '', 'g');
  IF v_phone = '' THEN
    RAISE EXCEPTION 'gateway number % has no phone', p_instance_id;
  END IF;
  -- A number bound to another org stays there.
  IF v_number.tenant_id IS NOT NULL AND v_number.tenant_id <> p_tenant_id THEN
    RAISE EXCEPTION 'gateway number % belongs to another org', p_instance_id;
  END IF;
  -- One line per gateway number: a number that already sends events, or that a line
  -- names, stays with that line.
  IF nullif(v_number."webhookUrl", '') IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.tenant_integrations other
    WHERE other.integration_type = 'manus_wa'
      AND other.settings->>'instance_id' = p_instance_id
  ) THEN
    RAISE EXCEPTION 'gateway number % already serves a line', p_instance_id;
  END IF;

  INSERT INTO public.tenant_integrations
    (tenant_id, integration_type, display_name, api_key, is_active, settings)
  VALUES (p_tenant_id, 'manus_wa', v_number.name, v_number."apiKey", true, jsonb_build_object(
    'instance_id', p_instance_id,
    'gateway_url', p_gateway_url,
    'webhook_secret', v_secret,
    'phone_number', v_phone,
    'country_code', '972',
    'status', 'CONNECTED'))
  RETURNING id INTO v_line_id;

  UPDATE wa_gateway.instances
    SET "webhookUrl" = p_webhook_url,
        "webhookSecret" = v_secret,
        tenant_id = p_tenant_id,
        "updatedAt" = now()
    WHERE id = p_instance_id;

  RETURN jsonb_build_object('integration_id', v_line_id, 'instance_id', p_instance_id);
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_attach_number(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_attach_number(uuid, text, text, text) TO service_role;
