-- Lead inserts are never rejected over their status (David 2026-12-18): an unknown or blank status on INSERT
-- is stored as the tenant's first active pipeline stage with a WARNING. Updates stay strict.
CREATE OR REPLACE FUNCTION public.leads_validate_pipeline_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tenant_id uuid;
  v_fallback text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  v_tenant_id := NEW.tenant_id;
  IF v_tenant_id IS NULL THEN
    IF NEW.agency_id IS NOT NULL THEN
      SELECT a.tenant_id INTO v_tenant_id FROM public.agencies a WHERE a.id = NEW.agency_id;
    ELSIF TG_OP = 'UPDATE' THEN
      v_tenant_id := OLD.tenant_id;
    ELSIF auth.uid() IS NOT NULL THEN
      SELECT tu.tenant_id INTO v_tenant_id FROM public.tenant_users tu
      WHERE tu.user_id = auth.uid() ORDER BY tu.created_at NULLS LAST LIMIT 1;
    END IF;
  END IF;

  IF v_tenant_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.tenant_id IS NULL THEN
    NEW.tenant_id := v_tenant_id;
  END IF;

  IF current_setting('aios.skip_lead_status_validation', true) = '1'
    AND public.aios_db_session_may_bypass_lead_guards()
  THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS NOT NULL AND btrim(NEW.status::text) <> '' AND EXISTS (
    SELECT 1 FROM public.lead_pipeline_stages s
    WHERE s.tenant_id = v_tenant_id AND s.stage_key = NEW.status::text AND s.is_active = true
    FOR SHARE OF s
  ) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT s.stage_key INTO v_fallback FROM public.lead_pipeline_stages s
    WHERE s.tenant_id = v_tenant_id AND s.is_active = true
    ORDER BY s.sort_order, s.created_at LIMIT 1;
    IF v_fallback IS NULL THEN
      RAISE WARNING 'lead insert for tenant % has no active pipeline stage; status kept as %', v_tenant_id, NEW.status;
      RETURN NEW;
    END IF;
    RAISE WARNING 'lead insert with status % is not an active stage of tenant %; stored as %', NEW.status, v_tenant_id, v_fallback;
    NEW.status := v_fallback;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Lead status "%" is not an active pipeline stage for tenant %', NEW.status, v_tenant_id
    USING ERRCODE = '23514';
END;
$function$;
