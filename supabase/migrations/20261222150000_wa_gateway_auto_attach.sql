-- A number connected on the AIOS gateway under an org becomes that org's line by itself:
-- once it is CONNECTED with a phone, belongs to an org (instances.tenant_id, set by the
-- gateway from the signed-in user's org) and no line serves it yet, it gets a manus_wa
-- line and sends its events to manus-wa-webhook (wa_gateway_attach_number). Before this,
-- a number scanned in the gateway screen stayed outside AIOS until someone attached it.
--
-- The line goes only to the number's own org; a number with no org is left alone. The
-- two URLs come from this database: the webhook from the vault secret project_url (the
-- one the crons use), the gateway from the vault secret wa_gateway_url, else the one
-- gateway URL every line on this database's numbers already names. When either is
-- missing, or the attach is refused, the number is left as it was and a warning is
-- logged: the gateway's own update never fails because of this.

CREATE OR REPLACE FUNCTION public.wa_gateway_line_endpoints()
RETURNS TABLE (webhook_url text, gateway_url text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_project text;
  v_gateway text;
  v_gateways text[];
BEGIN
  SELECT rtrim(decrypted_secret, '/') INTO v_project
    FROM vault.decrypted_secrets WHERE name = 'project_url' LIMIT 1;
  SELECT rtrim(decrypted_secret, '/') INTO v_gateway
    FROM vault.decrypted_secrets WHERE name = 'wa_gateway_url' LIMIT 1;
  IF v_gateway IS NULL THEN
    SELECT array_agg(DISTINCT rtrim(line.settings->>'gateway_url', '/')) INTO v_gateways
      FROM public.tenant_integrations line
      JOIN wa_gateway.instances number ON number.id = line.settings->>'instance_id'
      WHERE line.integration_type = 'manus_wa'
        AND nullif(line.settings->>'gateway_url', '') IS NOT NULL;
    IF coalesce(array_length(v_gateways, 1), 0) = 1 THEN
      v_gateway := v_gateways[1];
    END IF;
  END IF;
  webhook_url := CASE WHEN v_project IS NULL THEN NULL
    ELSE v_project || '/functions/v1/manus-wa-webhook' END;
  gateway_url := v_gateway;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_line_endpoints() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_line_endpoints() TO service_role;

-- True when the number should become its org's line now.
CREATE OR REPLACE FUNCTION public.wa_gateway_needs_line(p_number wa_gateway.instances)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT p_number.tenant_id IS NOT NULL
    AND p_number.status = 'CONNECTED'
    AND nullif(regexp_replace(coalesce(p_number."phoneNumber", ''), '\D', '', 'g'), '') IS NOT NULL
    AND nullif(p_number."webhookUrl", '') IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.tenant_integrations line
      WHERE line.integration_type = 'manus_wa'
        AND line.settings->>'instance_id' = p_number.id);
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_needs_line(wa_gateway.instances) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_needs_line(wa_gateway.instances) TO service_role;

-- Attaches the number to its org when it needs a line; returns the attach result or null.
CREATE OR REPLACE FUNCTION public.wa_gateway_auto_attach(p_instance_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_number wa_gateway.instances%ROWTYPE;
  v_ends record;
BEGIN
  SELECT * INTO v_number FROM wa_gateway.instances WHERE id = p_instance_id;
  IF NOT FOUND OR NOT public.wa_gateway_needs_line(v_number) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_ends FROM public.wa_gateway_line_endpoints();
  IF v_ends.webhook_url IS NULL OR v_ends.gateway_url IS NULL THEN
    RAISE WARNING 'wa_gateway_auto_attach %: no webhook or gateway url on this database, left unattached', p_instance_id;
    RETURN NULL;
  END IF;
  RETURN public.wa_gateway_attach_number(
    v_number.tenant_id, p_instance_id, v_ends.webhook_url, v_ends.gateway_url);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'wa_gateway_auto_attach %: %', p_instance_id, SQLERRM;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_auto_attach(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_auto_attach(text) TO service_role;

CREATE OR REPLACE FUNCTION wa_gateway.instances_auto_attach()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  -- The attach itself updates this row; that update must not attach again.
  IF pg_trigger_depth() > 1 THEN
    RETURN NULL;
  END IF;
  IF public.wa_gateway_needs_line(NEW) THEN
    PERFORM public.wa_gateway_auto_attach(NEW.id);
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION wa_gateway.instances_auto_attach() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS wa_gateway_instances_auto_attach ON wa_gateway.instances;
CREATE TRIGGER wa_gateway_instances_auto_attach
  AFTER INSERT OR UPDATE OF status, tenant_id, "phoneNumber", "webhookUrl" ON wa_gateway.instances
  FOR EACH ROW EXECUTE FUNCTION wa_gateway.instances_auto_attach();

-- Numbers already connected under an org with no line get one now.
DO $backfill$
DECLARE
  v_id text;
  v_result jsonb;
BEGIN
  FOR v_id IN SELECT id FROM wa_gateway.instances number WHERE public.wa_gateway_needs_line(number) LOOP
    v_result := public.wa_gateway_auto_attach(v_id);
    RAISE NOTICE 'wa_gateway auto attach backfill %: %', v_id, coalesce(v_result::text, 'skipped');
  END LOOP;
END
$backfill$;
