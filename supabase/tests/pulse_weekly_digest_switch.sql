-- Sunday digest claims and the instant-alert run lock
-- (20261206190000_pulse_weekly_digest_switch). Rolled back.
BEGIN;
DO $test$
DECLARE
  v_tenant uuid;
  -- 2026-12-06 is a Sunday; Israel is UTC+2 in December.
  v_0720 timestamptz := timestamptz '2026-12-06 07:20:00+02';
  v_0730 timestamptz := timestamptz '2026-12-06 07:30:00+02';
  v_0745 timestamptz := timestamptz '2026-12-06 07:45:00+02';
BEGIN
  -- A 07:20 send closes the slot: the 07:30 run must not send again.
  IF NOT public.sunday_digest_slot_open(NULL, v_0720, time '07:40') THEN
    RAISE EXCEPTION 'slot: the first Sunday run at 07:20 must claim';
  END IF;
  IF public.sunday_digest_slot_open(v_0720, v_0730, time '07:40') THEN
    RAISE EXCEPTION 'slot: a 07:30 run after a 07:20 send must not claim';
  END IF;

  -- Last week's send leaves this Sunday open; the window and the weekday hold.
  IF NOT public.sunday_digest_slot_open(v_0730 - interval '7 days', v_0730, time '07:40') THEN
    RAISE EXCEPTION 'slot: last Sunday''s send must not block this Sunday';
  END IF;
  IF public.sunday_digest_slot_open(NULL, v_0745, time '07:40') THEN
    RAISE EXCEPTION 'slot: 07:45 is outside the pulse window';
  END IF;
  IF NOT public.sunday_digest_slot_open(NULL, v_0745, time '07:50') THEN
    RAISE EXCEPTION 'slot: 07:45 is inside the health window';
  END IF;
  IF public.sunday_digest_slot_open(NULL, v_0730 + interval '1 day', time '07:40') THEN
    RAISE EXCEPTION 'slot: Monday must never claim';
  END IF;

  SELECT id INTO v_tenant FROM public.tenants ORDER BY id LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'Requires a tenant'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant) THEN
    INSERT INTO public.tenant_heartbeat_settings (tenant_id) VALUES (v_tenant);
  END IF;
  UPDATE public.tenant_heartbeat_settings SET campaign_pulse_enabled = true WHERE tenant_id = v_tenant;

  -- The weekly digest switch defaults on and stops only the pulse digest claim.
  IF NOT (SELECT campaign_pulse_weekly_digest_enabled FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant) THEN
    RAISE EXCEPTION 'switch: campaign_pulse_weekly_digest_enabled must default on';
  END IF;
  UPDATE public.tenant_heartbeat_settings
  SET campaign_pulse_weekly_digest_enabled = false,
    campaign_pulse_last_sent_at = NULL
  WHERE tenant_id = v_tenant;
  IF public.claim_campaign_pulse_delivery(v_tenant) THEN
    RAISE EXCEPTION 'switch: the pulse digest must not claim with the weekly switch off';
  END IF;
  IF (SELECT campaign_pulse_last_sent_at FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant) IS NOT NULL THEN
    RAISE EXCEPTION 'switch: a refused claim must not stamp campaign_pulse_last_sent_at';
  END IF;

  -- One instant-alert run at a time; the release or the expiry frees it.
  UPDATE public.tenant_heartbeat_settings SET instant_alerts_claimed_until = NULL WHERE tenant_id = v_tenant;
  IF NOT public.claim_instant_pulse_alerts_run(v_tenant, 180) THEN
    RAISE EXCEPTION 'lock: the first run must claim';
  END IF;
  IF public.claim_instant_pulse_alerts_run(v_tenant, 180) THEN
    RAISE EXCEPTION 'lock: a concurrent run must not claim';
  END IF;
  PERFORM public.release_instant_pulse_alerts_run(v_tenant);
  IF NOT public.claim_instant_pulse_alerts_run(v_tenant, 180) THEN
    RAISE EXCEPTION 'lock: a run after the release must claim';
  END IF;
  UPDATE public.tenant_heartbeat_settings
  SET instant_alerts_claimed_until = now() - interval '1 second'
  WHERE tenant_id = v_tenant;
  IF NOT public.claim_instant_pulse_alerts_run(v_tenant, 180) THEN
    RAISE EXCEPTION 'lock: an expired hold must not block the next run';
  END IF;

  -- Browsers may not claim.
  IF has_function_privilege('authenticated', 'public.claim_instant_pulse_alerts_run(uuid,integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claim_campaign_pulse_delivery(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.release_instant_pulse_alerts_run(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'grants: only the service role may claim';
  END IF;
END
$test$;
ROLLBACK;
