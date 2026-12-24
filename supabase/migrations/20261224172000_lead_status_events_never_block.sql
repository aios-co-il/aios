-- A failure while recording lead history no longer blocks the lead write. The
-- function is the one from 20261224160000_lead_status_events plus its EXCEPTION
-- block; grants and triggers stay as they are. A lost row shows as a gap: the
-- next row's old_value differs from the last new_value.
CREATE OR REPLACE FUNCTION public.leads_record_status_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_kind text;
  v_old_stage text;
  v_old_response text;
BEGIN
  IF NEW.tenant_id IS NULL THEN
    RAISE NOTICE 'leads_record_status_events: lead % has no tenant, no history row', NEW.id;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_kind := 'created';
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.tenant_id IS DISTINCT FROM NEW.tenant_id THEN
      v_kind := 'baseline';
    ELSE
      v_kind := 'changed';
      v_old_stage := OLD.status;
      v_old_response := lead_response_status_value(OLD.response_status);
    END IF;
  END IF;

  INSERT INTO lead_status_events
    (lead_id, tenant_id, field, kind, old_value, new_value, old_label, new_label, changed_by)
  SELECT
    NEW.id, NEW.tenant_id, v.field, v_kind, v.old_value, v.new_value,
    lead_status_label(NEW.tenant_id, v.field, v.old_value),
    lead_status_label(NEW.tenant_id, v.field, v.new_value),
    auth.uid()
  FROM (VALUES
    ('stage', v_old_stage, NEW.status),
    ('response_status', v_old_response, lead_response_status_value(NEW.response_status))
  ) AS v (field, old_value, new_value)
  WHERE v.new_value IS DISTINCT FROM v.old_value;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Saving the lead matters more than its history: log and go on.
  RAISE WARNING 'leads_record_status_events: % of lead % (tenant %) not recorded: % (%)',
    TG_OP, NEW.id, NEW.tenant_id, SQLERRM, SQLSTATE;
  RETURN NEW;
END;
$$;
