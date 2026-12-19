-- Moving a manus_wa line from the Manus gateway to the AIOS gateway (aios-co-il/wa-gateway),
-- and back. The same steps Carmen's line took on 08.12 by hand, now one call each way.
-- Keys stay inside the database: the line takes the gateway number's key, and the gateway
-- number sends its events with the line's existing webhook secret. Service role only.

CREATE TABLE IF NOT EXISTS wa_gateway.cutover_backup (
  integration_id uuid PRIMARY KEY,
  old_api_key text,
  old_settings jsonb NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE wa_gateway.cutover_backup ADD COLUMN IF NOT EXISTS new_instance_id text;
ALTER TABLE wa_gateway.cutover_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON wa_gateway.cutover_backup FROM PUBLIC, anon, authenticated;

-- Points the line at the gateway number that already serves its phone. Refuses unless the
-- number is connected and is the line's own phone, so the old line keeps working until then.
CREATE OR REPLACE FUNCTION public.wa_gateway_cut_over_line(
  p_integration_id uuid,
  p_instance_id text,
  p_webhook_url text,
  p_gateway_url text DEFAULT 'https://wa-gateway-eta.vercel.app'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_line public.tenant_integrations%ROWTYPE;
  v_number wa_gateway.instances%ROWTYPE;
BEGIN
  IF p_webhook_url IS NULL OR p_webhook_url !~ '^https://[^/]+/functions/v1/manus-wa-webhook$' THEN
    RAISE EXCEPTION 'webhook url must be https://<host>/functions/v1/manus-wa-webhook';
  END IF;
  -- Host only: send-manus-wa-message refuses a port or credentials (lineGatewayUrl).
  IF p_gateway_url IS NULL OR p_gateway_url !~ '^https://[A-Za-z0-9.-]+$' THEN
    RAISE EXCEPTION 'gateway url must be https://<host>, with no port or credentials';
  END IF;
  SELECT * INTO v_line FROM public.tenant_integrations
    WHERE id = p_integration_id AND integration_type = 'manus_wa' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no manus_wa line %', p_integration_id;
  END IF;
  IF nullif(v_line.settings->>'gateway_url', '') IS NOT NULL THEN
    RAISE EXCEPTION 'line % is already on a gateway', p_integration_id;
  END IF;
  IF nullif(v_line.settings->>'webhook_secret', '') IS NULL THEN
    RAISE EXCEPTION 'line % has no webhook secret', p_integration_id;
  END IF;
  SELECT * INTO v_number FROM wa_gateway.instances WHERE id = p_instance_id FOR UPDATE;
  IF NOT FOUND OR v_number.status <> 'CONNECTED' THEN
    RAISE EXCEPTION 'gateway number % is not connected', p_instance_id;
  END IF;
  IF regexp_replace(coalesce(v_number."phoneNumber", ''), '\D', '', 'g') = ''
     OR regexp_replace(coalesce(v_number."phoneNumber", ''), '\D', '', 'g')
        <> regexp_replace(coalesce(v_line.settings->>'phone_number', ''), '\D', '', 'g') THEN
    RAISE EXCEPTION 'gateway number % is not the line''s phone', p_instance_id;
  END IF;
  -- One line per gateway number: a number that already sends events, or that another line
  -- names, stays with that line.
  IF nullif(v_number."webhookUrl", '') IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.tenant_integrations other
    WHERE other.id <> v_line.id AND other.integration_type = 'manus_wa'
      AND other.settings->>'instance_id' = p_instance_id
  ) THEN
    RAISE EXCEPTION 'gateway number % already serves another line', p_instance_id;
  END IF;

  INSERT INTO wa_gateway.cutover_backup (integration_id, old_api_key, old_settings, new_instance_id)
    VALUES (v_line.id, v_line.api_key, v_line.settings, p_instance_id)
    ON CONFLICT (integration_id) DO UPDATE
      SET old_api_key = excluded.old_api_key, old_settings = excluded.old_settings,
          new_instance_id = excluded.new_instance_id, saved_at = now();

  UPDATE wa_gateway.instances
    SET "webhookUrl" = p_webhook_url,
        "webhookSecret" = v_line.settings->>'webhook_secret',
        "updatedAt" = now()
    WHERE id = p_instance_id;

  UPDATE public.tenant_integrations
    SET api_key = v_number."apiKey",
        settings = settings || jsonb_build_object(
          'instance_id', p_instance_id, 'gateway_url', p_gateway_url)
    WHERE id = v_line.id;

  RETURN jsonb_build_object('integration_id', v_line.id, 'instance_id', p_instance_id);
END;
$$;

-- Puts the line back on what it had before the cut-over, and stops the gateway number's events.
-- Only while the line is still on the number it was cut over to, so a second call changes nothing.
CREATE OR REPLACE FUNCTION public.wa_gateway_roll_back_line(p_integration_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_backup wa_gateway.cutover_backup%ROWTYPE;
  v_line public.tenant_integrations%ROWTYPE;
BEGIN
  -- Same lock order as the cut-over: the line first, then its backup.
  SELECT * INTO v_line FROM public.tenant_integrations
    WHERE id = p_integration_id AND integration_type = 'manus_wa' FOR UPDATE;
  SELECT * INTO v_backup FROM wa_gateway.cutover_backup
    WHERE integration_id = p_integration_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no cut-over saved for line %', p_integration_id;
  END IF;
  IF nullif(v_line.settings->>'gateway_url', '') IS NULL
     OR v_line.settings->>'instance_id' IS DISTINCT FROM v_backup.new_instance_id THEN
    RAISE EXCEPTION 'line % is not on the gateway number it was cut over to', p_integration_id;
  END IF;
  UPDATE public.tenant_integrations
    SET api_key = v_backup.old_api_key, settings = v_backup.old_settings
    WHERE id = p_integration_id;
  UPDATE wa_gateway.instances
    SET "webhookUrl" = NULL, "updatedAt" = now()
    WHERE id = v_backup.new_instance_id;
  RETURN jsonb_build_object('integration_id', p_integration_id,
    'instance_id', v_backup.old_settings->>'instance_id');
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_cut_over_line(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_cut_over_line(uuid, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.wa_gateway_roll_back_line(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_roll_back_line(uuid) TO service_role;
