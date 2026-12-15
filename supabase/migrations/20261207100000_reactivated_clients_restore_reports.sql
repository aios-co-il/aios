-- A client that comes back to active gets back the reports that were switched
-- off because it stopped being active. David, 2026-12-07: "if a client becomes
-- paused and then returns to active, its reports return to active too".
-- A report someone switched off by hand stays off.

-- The older duplicate (deactivate_reports_for_inactive_client, from the
-- 2026-10-09 catch-up) switched the same tables off without the mark and ran
-- first, so the trigger below would find nothing left to mark. It is retired.
DROP TRIGGER IF EXISTS deactivate_reports_for_inactive_client ON public.clients;
DROP FUNCTION IF EXISTS public.deactivate_reports_for_inactive_client();

-- Marks a report table that was switched off because its client stopped being
-- active, so reactivating the client knows which tables to switch back on.
ALTER TABLE public.crm_tables
  ADD COLUMN IF NOT EXISTS switched_off_with_client boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.crm_tables.switched_off_with_client IS
  'true while campaign_active is false only because the client stopped being active; reactivating the client switches the table back on.';

-- Clears the mark when anything other than the client-status trigger writes a
-- report's on/off state (a person, Carmen, the API, even rewriting the same
-- value), or when the report moves to another client, so a table switched off
-- by hand, or marked for another client, is never switched back on.
CREATE OR REPLACE FUNCTION public.clear_switched_off_with_client()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RETURN NEW;
  END IF;

  IF TG_ARGV[0] = 'campaign_active'
     AND NEW.switched_off_with_client IS NOT DISTINCT FROM OLD.switched_off_with_client THEN
    NEW.switched_off_with_client := false;
  ELSIF TG_ARGV[0] = 'client_id'
     AND NEW.client_id IS DISTINCT FROM OLD.client_id THEN
    NEW.switched_off_with_client := false;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.clear_switched_off_with_client() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trigger_clear_switched_off_with_client ON public.crm_tables;
CREATE TRIGGER trigger_clear_switched_off_with_client
BEFORE UPDATE OF campaign_active ON public.crm_tables
FOR EACH ROW EXECUTE FUNCTION public.clear_switched_off_with_client('campaign_active');

DROP TRIGGER IF EXISTS trigger_clear_switched_off_with_client_move ON public.crm_tables;
CREATE TRIGGER trigger_clear_switched_off_with_client_move
BEFORE UPDATE OF client_id ON public.crm_tables
FOR EACH ROW EXECUTE FUNCTION public.clear_switched_off_with_client('client_id');

-- Switches a client's report tables off when the client stops being active
-- and marks them, and switches the marked tables back on when it returns to
-- active, and only then (not on the way through onboarding). Tables are
-- matched by client id alone: a shared agency's report
-- table can sit in another tenant than the client row, and the client row
-- decides.
CREATE OR REPLACE FUNCTION public.deactivate_reports_of_inactive_client()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RETURN NEW;
  END IF;

  IF NEW.status IN ('paused', 'ended', 'inactive')
     AND (OLD.status IS NULL OR OLD.status NOT IN ('paused', 'ended', 'inactive')) THEN
    UPDATE public.crm_tables
    SET campaign_active = false,
        switched_off_with_client = true
    WHERE client_id = NEW.id
      AND campaign_active;
  ELSIF NEW.status = 'active'
     AND OLD.status IS DISTINCT FROM 'active' THEN
    UPDATE public.crm_tables
    SET campaign_active = true,
        switched_off_with_client = false
    WHERE client_id = NEW.id
      AND switched_off_with_client;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.deactivate_reports_of_inactive_client() FROM PUBLIC, anon, authenticated;

-- No backfill: whether a table that is off today was switched off with its
-- client or by hand cannot be told apart, so tables already off stay off
-- until someone switches them on.
