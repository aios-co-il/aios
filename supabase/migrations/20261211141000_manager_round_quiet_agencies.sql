-- Manager round quiet agencies (agency pilot, 2026-12-11): an owner lists
-- agencies in pulse_alert_rules.manager.quiet_agency_ids; the round records
-- their clients' findings and never sends them (_shared/manager-round/agency-quiet.ts).
--
-- This trigger stamps manager.agency_since.<agency> = now() when an agency
-- leaves the list, keeps the stamps of agencies that stay out of it and drops
-- the stamp of an agency put back on it. A writer's own agency_since is never
-- used, so nothing that happened while an agency was quiet is sent after it is
-- released. It runs after carmen_manager_settings_guard (trigger names fire in
-- alphabetical order), which has already kept the stored manager block for a
-- writer that omits it and refused a non-owner's change to the list.
-- No settings are changed by this migration.

-- Stamps manager.agency_since from the change to manager.quiet_agency_ids.
CREATE OR REPLACE FUNCTION public.carmen_manager_settings_quiet_agencies()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_old jsonb := '{}'::jsonb;
  v_new jsonb;
  v_old_quiet text[];
  v_new_quiet text[];
  v_since jsonb := '{}'::jsonb;
  k record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT CASE WHEN jsonb_typeof(s.pulse_alert_rules -> 'manager') = 'object'
      THEN s.pulse_alert_rules -> 'manager' END
    INTO v_old
    FROM public.tenant_heartbeat_settings AS s
    WHERE s.tenant_id = NEW.tenant_id;
    v_old := coalesce(v_old, '{}'::jsonb);
  ELSIF TG_OP = 'UPDATE' AND jsonb_typeof(OLD.pulse_alert_rules -> 'manager') = 'object' THEN
    v_old := OLD.pulse_alert_rules -> 'manager';
  END IF;

  IF jsonb_typeof(NEW.pulse_alert_rules -> 'manager') IS DISTINCT FROM 'object' THEN
    RETURN NEW;
  END IF;
  v_new := NEW.pulse_alert_rules -> 'manager';

  SELECT coalesce(array_agg(x), '{}') INTO v_old_quiet
  FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(v_old -> 'quiet_agency_ids') = 'array'
    THEN v_old -> 'quiet_agency_ids' ELSE '[]'::jsonb END) AS x;
  SELECT coalesce(array_agg(x), '{}') INTO v_new_quiet
  FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(v_new -> 'quiet_agency_ids') = 'array'
    THEN v_new -> 'quiet_agency_ids' ELSE '[]'::jsonb END) AS x;

  -- Stored stamps of agencies that are not quiet now are kept.
  IF jsonb_typeof(v_old -> 'agency_since') = 'object' THEN
    FOR k IN SELECT * FROM jsonb_each(v_old -> 'agency_since') LOOP
      IF NOT k.key = ANY (v_new_quiet) THEN
        v_since := v_since || jsonb_build_object(k.key, k.value);
      END IF;
    END LOOP;
  END IF;

  -- An agency that left the list starts now.
  SELECT v_since || coalesce(jsonb_object_agg(q, to_jsonb(now())), '{}'::jsonb)
  INTO v_since
  FROM unnest(v_old_quiet) AS q
  WHERE NOT q = ANY (v_new_quiet);

  v_new := v_new - 'agency_since';
  IF v_since <> '{}'::jsonb THEN
    v_new := v_new || jsonb_build_object('agency_since', v_since);
  END IF;
  NEW.pulse_alert_rules := NEW.pulse_alert_rules || jsonb_build_object('manager', v_new);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_manager_settings_quiet_agencies() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS carmen_manager_settings_quiet_agencies ON public.tenant_heartbeat_settings;
CREATE TRIGGER carmen_manager_settings_quiet_agencies
  BEFORE INSERT OR UPDATE OF pulse_alert_rules ON public.tenant_heartbeat_settings
  FOR EACH ROW EXECUTE FUNCTION public.carmen_manager_settings_quiet_agencies();
