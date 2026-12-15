-- Records who switched a report table on or off, when, and through what.
-- 13.12 the BEVERTECH report sat switched off from before 30.11 and nobody
-- could tell who switched it off: no column or log kept it. The pulse's
-- report_off_spending alert names it from these columns.

ALTER TABLE public.crm_tables
  ADD COLUMN IF NOT EXISTS campaign_active_changed_at timestamptz,
  ADD COLUMN IF NOT EXISTS campaign_active_changed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS campaign_active_changed_via text;

ALTER TABLE public.crm_tables
  DROP CONSTRAINT IF EXISTS crm_tables_campaign_active_changed_via_check;
ALTER TABLE public.crm_tables
  ADD CONSTRAINT crm_tables_campaign_active_changed_via_check
  CHECK (campaign_active_changed_via IS NULL
         OR campaign_active_changed_via IN ('app', 'carmen', 'client_status', 'system'));

COMMENT ON COLUMN public.crm_tables.campaign_active_changed_at IS
  'When campaign_active last changed value (set by trigger_record_campaign_active_change).';
COMMENT ON COLUMN public.crm_tables.campaign_active_changed_by IS
  'The user who last changed campaign_active: the signed-in caller, or the user a service-role writer names; null when unknown.';
COMMENT ON COLUMN public.crm_tables.campaign_active_changed_via IS
  'app (a person in the app or API), carmen (Carmen''s tool), client_status (the client stopped or returned to active), system (any other service-role write).';

-- Stamps the change when campaign_active changes value. A signed-in caller is
-- always the one recorded. A service-role writer (no auth.uid()) names the
-- author by sending a fresh campaign_active_changed_at with the user and
-- 'app' or 'carmen' in the same update; a write that does not touch
-- changed_at is 'system' with no user, so an earlier author never carries
-- over. A change made inside the client-status trigger (nested, and flipping
-- switched_off_with_client) is 'client_status'. Signed-in callers cannot
-- rewrite the stamp without changing the value.
CREATE OR REPLACE FUNCTION public.record_campaign_active_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_named boolean;
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RETURN NEW;
  END IF;

  IF NEW.campaign_active IS NOT DISTINCT FROM OLD.campaign_active THEN
    IF v_caller IS NOT NULL THEN
      NEW.campaign_active_changed_at := OLD.campaign_active_changed_at;
      NEW.campaign_active_changed_by := OLD.campaign_active_changed_by;
      NEW.campaign_active_changed_via := OLD.campaign_active_changed_via;
    END IF;
    RETURN NEW;
  END IF;

  v_named := v_caller IS NULL
    AND NEW.campaign_active_changed_at IS DISTINCT FROM OLD.campaign_active_changed_at
    AND NEW.campaign_active_changed_via IN ('app', 'carmen');

  NEW.campaign_active_changed_by := CASE
    WHEN v_caller IS NOT NULL THEN v_caller
    WHEN v_named THEN NEW.campaign_active_changed_by
  END;
  NEW.campaign_active_changed_via := CASE
    WHEN pg_trigger_depth() > 1
         AND NEW.switched_off_with_client IS DISTINCT FROM OLD.switched_off_with_client
      THEN 'client_status'
    WHEN v_named THEN NEW.campaign_active_changed_via
    WHEN v_caller IS NOT NULL
         AND NEW.campaign_active_changed_via = 'carmen' THEN 'carmen'
    WHEN v_caller IS NOT NULL THEN 'app'
    ELSE 'system'
  END;
  NEW.campaign_active_changed_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.record_campaign_active_change() FROM PUBLIC, anon, authenticated;

-- Fires on every update (not only UPDATE OF campaign_active) so the stamp
-- columns cannot be rewritten on their own by a signed-in caller.
DROP TRIGGER IF EXISTS trigger_record_campaign_active_change ON public.crm_tables;
CREATE TRIGGER trigger_record_campaign_active_change
BEFORE UPDATE ON public.crm_tables
FOR EACH ROW EXECUTE FUNCTION public.record_campaign_active_change();

-- No backfill: who switched the tables that are off today was never kept.
