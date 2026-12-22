-- Carmen writes the client-card drafts of MarketingCaptain's WhatsApp groups
-- herself (kinds.card_stale_group.card_write), so nobody is asked to approve
-- them. Only this switch changes: the mode, and so what is sent, stays.
-- Pinned by id, and only while the switch was never set, so an owner's choice
-- is kept; on a database without this tenant (Staging, Preview) it changes
-- nothing. Fires carmen_manager_settings_guard: no owner check (no auth.uid()
-- here), the kind's notify_since is copied from the tenant's, and no ladder
-- resets, since the kind's mode and enabled keys do not change.
DO $card_write_on$
DECLARE
  v_rows integer;
BEGIN
  UPDATE public.tenant_heartbeat_settings AS s
  SET pulse_alert_rules = s.pulse_alert_rules
    || jsonb_build_object('manager', s.pulse_alert_rules -> 'manager'
      || jsonb_build_object('kinds',
        coalesce(s.pulse_alert_rules #> '{manager,kinds}', '{}'::jsonb)
        || jsonb_build_object('card_stale_group',
          coalesce(s.pulse_alert_rules #> '{manager,kinds,card_stale_group}', '{}'::jsonb)
          || '{"card_write": true}'::jsonb)))
  WHERE s.tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019' -- MarketingCaptain
    AND jsonb_typeof(s.pulse_alert_rules -> 'manager') = 'object'
    AND s.pulse_alert_rules #> '{manager,kinds,card_stale_group,card_write}' IS NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RAISE NOTICE 'card_write turned on for % tenant(s)', v_rows;
END
$card_write_on$;
