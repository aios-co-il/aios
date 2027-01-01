-- Unusual ad-budget changes alert DMM's owners by WhatsApp, as they already do
-- in MarketingCaptain (the owner's decision, 2027-01-01).
-- Only the budget_change kind starts sending: DMM's round stays in 'observe'
-- for everything else, and its owners get no morning brief from it
-- (tenant-steps.ts). Set only while the kind has no mode of its own, so a
-- later choice is never overwritten. Pinned by id: on a database without the
-- org (Staging, Preview) this changes nothing.
-- Fires carmen_manager_settings_guard: no owner check (no auth.uid() here),
-- notify_since is stamped now(), so no earlier change is sent, and the kind's
-- ladders are reset (nothing is planned in observe).
DO $budget_alerts_on$
DECLARE
  c_dmm constant uuid := '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
  v_rows integer;
BEGIN
  UPDATE public.tenant_heartbeat_settings AS s
  SET pulse_alert_rules = s.pulse_alert_rules
    || jsonb_build_object('manager', s.pulse_alert_rules -> 'manager'
      || jsonb_build_object('kinds',
        coalesce(s.pulse_alert_rules #> '{manager,kinds}', '{}'::jsonb)
        || jsonb_build_object('budget_change',
          coalesce(s.pulse_alert_rules #> '{manager,kinds,budget_change}', '{}'::jsonb)
          || '{"mode": "david_only"}'::jsonb)))
  WHERE s.tenant_id = c_dmm
    AND jsonb_typeof(s.pulse_alert_rules -> 'manager') = 'object'
    AND s.pulse_alert_rules #> '{manager,kinds,budget_change,mode}' IS NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RAISE NOTICE 'budget alerts turned on for % tenant(s)', v_rows;
END
$budget_alerts_on$;
