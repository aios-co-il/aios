-- Carmen's pulse deliveries, three fixes on tenant_heartbeat_settings:
-- 1. campaign_pulse_weekly_digest_enabled: its own switch for the Sunday 07:30
--    pulse digest. campaign_pulse_enabled keeps the instant alerts and the
--    Sunday health digest; the weekly digest now needs both on.
-- 2. The Sunday claims sent twice: their window opens at 07:20 but the slot a
--    send must predate was 07:30, so a 07:20 run and a 07:30 run both claimed.
--    The slot is now the window's start (sunday_digest_slot_open).
-- 3. instant_alerts_claimed_until: one instant-alert run per tenant at a time.
--    Concurrent snapshot refreshes (Facebook, Google Ads, ecommerce syncs) each
--    read the alert log before any of them wrote it and sent the same alert.

ALTER TABLE public.tenant_heartbeat_settings
  ADD COLUMN IF NOT EXISTS campaign_pulse_weekly_digest_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS instant_alerts_claimed_until timestamptz;

COMMENT ON COLUMN public.tenant_heartbeat_settings.campaign_pulse_weekly_digest_enabled IS
  'Sends the Sunday 07:30 pulse digest (with campaign_pulse_enabled). Off keeps instant alerts and the health digest.';
COMMENT ON COLUMN public.tenant_heartbeat_settings.instant_alerts_claimed_until IS
  'Until when one campaign-pulse-snapshot run holds the tenant''s instant alerts (claim_instant_pulse_alerts_run).';

-- Whether a Sunday digest last sent at p_last_sent_at may go out at p_now:
-- Sunday, from 07:20 to before p_window_end Asia/Jerusalem, not yet sent today.
CREATE OR REPLACE FUNCTION public.sunday_digest_slot_open(
  p_last_sent_at timestamptz,
  p_now timestamptz,
  p_window_end time
) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  WITH local AS (
    SELECT timezone('Asia/Jerusalem', p_now) AS now_local
  )
  SELECT EXTRACT(ISODOW FROM now_local) = 7
    AND now_local::time >= time '07:20'
    AND now_local::time < p_window_end
    AND (
      p_last_sent_at IS NULL
      OR timezone('Asia/Jerusalem', p_last_sent_at)
        < date_trunc('day', now_local) + interval '7 hours 20 minutes'
    )
  FROM local;
$$;

REVOKE ALL ON FUNCTION public.sunday_digest_slot_open(timestamptz, timestamptz, time) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sunday_digest_slot_open(timestamptz, timestamptz, time) TO service_role;

-- Claims this Sunday's pulse digest for the tenant: once per Sunday, only with
-- the pulse and the weekly digest switched on.
CREATE OR REPLACE FUNCTION public.claim_campaign_pulse_delivery(p_tenant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  affected_rows integer := 0;
BEGIN
  UPDATE public.tenant_heartbeat_settings
  SET campaign_pulse_last_sent_at = now()
  WHERE tenant_id = p_tenant_id
    AND campaign_pulse_enabled = true
    AND campaign_pulse_weekly_digest_enabled = true
    AND public.sunday_digest_slot_open(campaign_pulse_last_sent_at, now(), time '07:40');
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_campaign_pulse_delivery(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_campaign_pulse_delivery(uuid) TO service_role;

-- Claims this Sunday's health digest for the tenant: once per Sunday, with the
-- pulse switched on (the weekly digest switch does not stop it).
CREATE OR REPLACE FUNCTION public.claim_health_digest_delivery(p_tenant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  affected_rows integer := 0;
BEGIN
  UPDATE public.tenant_heartbeat_settings
  SET health_digest_last_sent_at = now()
  WHERE tenant_id = p_tenant_id
    AND campaign_pulse_enabled = true
    AND public.sunday_digest_slot_open(health_digest_last_sent_at, now(), time '07:50');
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_health_digest_delivery(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_health_digest_delivery(uuid) TO service_role;

-- Holds the tenant's instant alerts for one run for up to p_seconds; false
-- while another run holds them.
CREATE OR REPLACE FUNCTION public.claim_instant_pulse_alerts_run(
  p_tenant_id uuid,
  p_seconds integer DEFAULT 180
) RETURNS boolean
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  affected_rows integer := 0;
BEGIN
  UPDATE public.tenant_heartbeat_settings
  SET instant_alerts_claimed_until = now() + make_interval(secs => greatest(coalesce(p_seconds, 180), 30))
  WHERE tenant_id = p_tenant_id
    AND (instant_alerts_claimed_until IS NULL OR instant_alerts_claimed_until <= now());
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_instant_pulse_alerts_run(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_instant_pulse_alerts_run(uuid, integer) TO service_role;

-- Lets the next run take the tenant's instant alerts.
CREATE OR REPLACE FUNCTION public.release_instant_pulse_alerts_run(p_tenant_id uuid)
RETURNS void
LANGUAGE sql
SET search_path TO 'public'
AS $$
  UPDATE public.tenant_heartbeat_settings
  SET instant_alerts_claimed_until = NULL
  WHERE tenant_id = p_tenant_id;
$$;

REVOKE ALL ON FUNCTION public.release_instant_pulse_alerts_run(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_instant_pulse_alerts_run(uuid) TO service_role;
