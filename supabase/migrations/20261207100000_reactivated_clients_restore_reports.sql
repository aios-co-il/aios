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

-- Clears the mark whenever a report is switched on or off by anything other
-- than the client-status trigger (a person, Carmen, the API), so a table
-- switched off by hand is never switched back on by a reactivation.
CREATE OR REPLACE FUNCTION public.clear_switched_off_with_client()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.campaign_active IS DISTINCT FROM OLD.campaign_active
     AND NEW.switched_off_with_client IS NOT DISTINCT FROM OLD.switched_off_with_client THEN
    NEW.switched_off_with_client := false;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.clear_switched_off_with_client() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trigger_clear_switched_off_with_client ON public.crm_tables;
CREATE TRIGGER trigger_clear_switched_off_with_client
BEFORE UPDATE OF campaign_active ON public.crm_tables
FOR EACH ROW EXECUTE FUNCTION public.clear_switched_off_with_client();

-- Switches a client's report tables off when the client stops being active
-- and marks them, and switches the marked tables back on when it returns to
-- active. Tables are matched by client id alone: a shared agency's report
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
  ELSIF OLD.status IN ('paused', 'ended', 'inactive')
     AND (NEW.status IS NULL OR NEW.status NOT IN ('paused', 'ended', 'inactive')) THEN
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

-- Data fix: tables that are off while their client is not active were switched
-- off with the client (the 2026-11-11 trigger and its data fix), so they come
-- back when the client returns. Tables of active clients are left as they are.
UPDATE public.crm_tables AS t
SET switched_off_with_client = true
FROM public.clients AS c
WHERE c.id = t.client_id
  AND c.status IN ('paused', 'ended', 'inactive')
  AND t.campaign_active = false
  AND NOT t.switched_off_with_client;
