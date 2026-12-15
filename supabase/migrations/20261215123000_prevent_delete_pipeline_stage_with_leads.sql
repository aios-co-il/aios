-- Prevent deleting, renaming, or deactivating a lead pipeline stage while
-- active leads are still assigned to it (#1692).

-- Blocks removing or deactivating a pipeline stage that still holds active leads.
CREATE OR REPLACE FUNCTION public.lead_pipeline_stages_prevent_delete_with_leads()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  active_lead_count bigint;
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- Allow ON DELETE CASCADE from tenants (parent row is already gone) or nested trigger cascades.
    IF pg_trigger_depth() > 1
      OR NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id)
    THEN
      RETURN OLD;
    END IF;

    SELECT COUNT(*)
    INTO active_lead_count
    FROM public.leads l
    WHERE l.tenant_id = OLD.tenant_id
      AND l.status = OLD.stage_key
      AND l.archived_at IS NULL;

    IF active_lead_count > 0 THEN
      RAISE EXCEPTION 'Cannot delete pipeline stage "%" while % active lead(s) are assigned to it',
        OLD.stage_key, active_lead_count
        USING ERRCODE = '23503';
    END IF;

    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE'
    AND (NEW.stage_key IS DISTINCT FROM OLD.stage_key OR (OLD.is_active AND NOT NEW.is_active))
  THEN
    SELECT COUNT(*)
    INTO active_lead_count
    FROM public.leads l
    WHERE l.tenant_id = OLD.tenant_id
      AND l.status = OLD.stage_key
      AND l.archived_at IS NULL;

    IF active_lead_count > 0 THEN
      RAISE EXCEPTION 'Cannot modify or deactivate pipeline stage "%" while % active lead(s) are assigned to it',
        OLD.stage_key, active_lead_count
        USING ERRCODE = '23503';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.lead_pipeline_stages_prevent_delete_with_leads() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS lead_pipeline_stages_prevent_delete_with_leads ON public.lead_pipeline_stages;
CREATE TRIGGER lead_pipeline_stages_prevent_delete_with_leads
  BEFORE DELETE OR UPDATE OF stage_key, is_active ON public.lead_pipeline_stages
  FOR EACH ROW
  EXECUTE FUNCTION public.lead_pipeline_stages_prevent_delete_with_leads();
