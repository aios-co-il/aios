-- Agency pilot rollout (from 20.12): daily pulse exceptions go to the client's
-- responsible campaigner in MarketingCaptain and DMM, and never for Felix's
-- agency in DMM (tracking only). Approved plan:
-- https://claude.ai/artifact/BE4SxGB8QLfhLvCLX1Nibm
--
-- MarketingCaptain also gets the 09:00 / 16:00 approval bundle
-- (manager.approval_bundle). Otherwise only the two pulse kinds change: each gets enabled = true and its own mode
-- 'team'. The tenant mode (observe) and every other kind stay as they are.
-- DMM's kinds are switched on only after Felix's agency is found, by name,
-- exactly once, and put on manager.quiet_agency_ids; otherwise DMM is left
-- untouched and a notice says why, so a miss never sends anything.
-- Pinned by id; on a database without these tenants (Staging, Preview) it
-- changes nothing. Fires carmen_manager_settings_guard, which stamps each
-- kind's notify_since, so nothing older than this release is sent.
DO $pilot_rollout$
DECLARE
  v_mc constant uuid := '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019';  -- MarketingCaptain
  v_dmm constant uuid := '6ad8f321-25db-4a04-8e44-e57a7c8961b2'; -- DMM
  v_kinds constant jsonb := jsonb_build_object(
    'kpi_exception', jsonb_build_object('enabled', true, 'mode', 'team'),
    'no_results_spend', jsonb_build_object('enabled', true, 'mode', 'team'));
  v_felix uuid[];
  v_tenants uuid[] := ARRAY[v_mc];
  v_rows integer;
BEGIN
  SELECT array_agg(a.id) INTO v_felix
  FROM public.agencies a
  WHERE a.tenant_id = v_dmm
    AND (a.name ILIKE '%felix%' OR a.name LIKE '%פליקס%'
      OR a.contact_name ILIKE '%felix%' OR a.contact_name LIKE '%פליקס%');

  IF coalesce(array_length(v_felix, 1), 0) = 1 THEN
    UPDATE public.tenant_heartbeat_settings AS s
    SET pulse_alert_rules = coalesce(s.pulse_alert_rules, '{}'::jsonb)
      || jsonb_build_object('manager',
        CASE WHEN jsonb_typeof(s.pulse_alert_rules -> 'manager') = 'object'
          THEN s.pulse_alert_rules -> 'manager' ELSE '{}'::jsonb END
        || jsonb_build_object('quiet_agency_ids',
          (SELECT coalesce(jsonb_agg(DISTINCT x), '[]'::jsonb) FROM (
            SELECT jsonb_array_elements_text(
              CASE WHEN jsonb_typeof(s.pulse_alert_rules -> 'manager' -> 'quiet_agency_ids') = 'array'
                THEN s.pulse_alert_rules -> 'manager' -> 'quiet_agency_ids' ELSE '[]'::jsonb END) AS x
            UNION SELECT v_felix[1]::text) q)))
    WHERE s.tenant_id = v_dmm;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows = 1 THEN
      v_tenants := v_tenants || v_dmm;
    END IF;
  ELSE
    RAISE NOTICE 'agency pilot: Felix''s agency not found exactly once in DMM (% matches); DMM left as it is',
      coalesce(array_length(v_felix, 1), 0);
  END IF;

  UPDATE public.tenant_heartbeat_settings AS s
  SET pulse_alert_rules = coalesce(s.pulse_alert_rules, '{}'::jsonb)
    || jsonb_build_object('manager', m.manager
      || jsonb_build_object('kinds', m.kinds || jsonb_build_object(
        'kpi_exception', coalesce(m.kinds -> 'kpi_exception', '{}'::jsonb) || (v_kinds -> 'kpi_exception'),
        'no_results_spend', coalesce(m.kinds -> 'no_results_spend', '{}'::jsonb) || (v_kinds -> 'no_results_spend'))))
  FROM (
    SELECT t.tenant_id,
      CASE WHEN jsonb_typeof(t.pulse_alert_rules -> 'manager') = 'object'
        THEN t.pulse_alert_rules -> 'manager' ELSE '{}'::jsonb END AS manager,
      CASE WHEN jsonb_typeof(t.pulse_alert_rules -> 'manager' -> 'kinds') = 'object'
        THEN t.pulse_alert_rules -> 'manager' -> 'kinds' ELSE '{}'::jsonb END AS kinds
    FROM public.tenant_heartbeat_settings t
  ) AS m
  WHERE s.tenant_id = m.tenant_id AND s.tenant_id = ANY (v_tenants);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RAISE NOTICE 'agency pilot: pulse exceptions on (team) for % tenant(s)', v_rows;

  -- The 09:00 / 16:00 approval bundle to MarketingCaptain's brief recipients only.
  UPDATE public.tenant_heartbeat_settings AS s
  SET pulse_alert_rules = coalesce(s.pulse_alert_rules, '{}'::jsonb)
    || jsonb_build_object('manager',
      CASE WHEN jsonb_typeof(s.pulse_alert_rules -> 'manager') = 'object'
        THEN s.pulse_alert_rules -> 'manager' ELSE '{}'::jsonb END
      || jsonb_build_object('approval_bundle', true))
  WHERE s.tenant_id = v_mc;
END
$pilot_rollout$;
