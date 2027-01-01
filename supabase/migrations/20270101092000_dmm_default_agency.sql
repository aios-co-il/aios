-- New clients in DMM open under DMM-LTD by default (David, 2027-01-01).
--
-- agencies.is_default is the organization's setting, which an owner changes on
-- the Agencies page. DMM never chose one, so a client or lead without a chosen
-- agency fell to the oldest, DMM-MC.
--
-- Touches one row by id, only while DMM has no default, so it never overrides
-- an owner's choice. Where the row does not exist (Staging, a local database)
-- it changes nothing. No existing client or lead moves. The trigger
-- trg_single_default_agency keeps one default per organization.
UPDATE public.agencies AS a
SET is_default = true
WHERE a.id = '25b9754c-27af-424a-93c5-4a58816f7a1f'
  AND a.tenant_id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2'
  AND NOT EXISTS (
    SELECT 1 FROM public.agencies AS other
    WHERE other.tenant_id = a.tenant_id AND other.is_default
  );
