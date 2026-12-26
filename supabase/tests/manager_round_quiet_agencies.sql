-- Manager round quiet agencies: agency_since is stamped by the database when an agency leaves the list. Every write rolls back.
BEGIN;
CREATE TEMP TABLE quiet_agency_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  v_tenant uuid;
  v_manager jsonb;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK quiet agencies', 'qa-quiet-agencies-' || gen_random_uuid()) RETURNING id INTO v_tenant;
  -- A tenant may already have its settings row (created with the tenant).
  IF NOT EXISTS (SELECT 1 FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant) THEN
    INSERT INTO public.tenant_heartbeat_settings (tenant_id) VALUES (v_tenant);
  END IF;
  UPDATE public.tenant_heartbeat_settings
    SET pulse_alert_rules = '{"manager": {"mode": "observe", "quiet_agency_ids": ["felix", "david"],
      "agency_since": {"forged": "2020-01-01T00:00:00Z"}}}'::jsonb
    WHERE tenant_id = v_tenant;
  SELECT pulse_alert_rules -> 'manager' INTO v_manager FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant;
  INSERT INTO quiet_agency_results VALUES ('a writer''s own stamp is dropped', NOT v_manager ? 'agency_since');

  UPDATE public.tenant_heartbeat_settings
    SET pulse_alert_rules = jsonb_set(pulse_alert_rules, '{manager,quiet_agency_ids}', '["felix"]')
    WHERE tenant_id = v_tenant;
  SELECT pulse_alert_rules -> 'manager' INTO v_manager FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant;
  INSERT INTO quiet_agency_results VALUES ('a released agency is stamped now',
    (v_manager -> 'agency_since' ->> 'david')::timestamptz = now());
  INSERT INTO quiet_agency_results VALUES ('a quiet agency has no stamp', NOT v_manager -> 'agency_since' ? 'felix');

  UPDATE public.tenant_heartbeat_settings
    SET pulse_alert_rules = jsonb_set(pulse_alert_rules, '{manager,agency_since,david}', '"2020-01-01T00:00:00Z"')
    WHERE tenant_id = v_tenant;
  SELECT pulse_alert_rules -> 'manager' INTO v_manager FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant;
  INSERT INTO quiet_agency_results VALUES ('a backdated stamp is refused',
    (v_manager -> 'agency_since' ->> 'david')::timestamptz = now());

  UPDATE public.tenant_heartbeat_settings
    SET pulse_alert_rules = jsonb_set(pulse_alert_rules, '{manager,quiet_agency_ids}', '["felix", "david"]')
    WHERE tenant_id = v_tenant;
  SELECT pulse_alert_rules -> 'manager' INTO v_manager FROM public.tenant_heartbeat_settings WHERE tenant_id = v_tenant;
  INSERT INTO quiet_agency_results VALUES ('quiet again drops the stamp', NOT v_manager ? 'agency_since');
END;
$test$;

INSERT INTO quiet_agency_results SELECT 'trigger function closed to authenticated',
  NOT has_function_privilege('authenticated', 'public.carmen_manager_settings_quiet_agencies()', 'EXECUTE');

DO $$ BEGIN IF EXISTS (SELECT 1 FROM quiet_agency_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Quiet agencies regression failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM quiet_agency_results r WHERE passed IS NOT TRUE);
END IF; END $$;

ROLLBACK;
