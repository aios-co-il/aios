-- Removes the temporary Promo hiring-form fix applied directly on Production
-- (versions 20261130102120, 20261130103616, 20261130104527, recorded here as
-- stubs, and 20261201193650). Flows e2f32644… and af63d893… now add the tag and
-- the agency with the add_lead_tag / assign_agency actions, and
-- sync-facebook-leads fills name and phone from the form's saved
-- field_mappings, so the triggers only repeated that work.
--
-- The triggers exist only on Production. The function
-- maan_hiring_form_set_agency also exists on Staging and Preview branches,
-- from 20261201193650, without a trigger.

DROP TRIGGER IF EXISTS trg_maan_hiring_form_add_tag ON public.leads;
DROP TRIGGER IF EXISTS trg_maan_hiring_form_set_agency ON public.leads;

DROP FUNCTION IF EXISTS public.maan_hiring_form_add_tag();
DROP FUNCTION IF EXISTS public.maan_hiring_form_set_agency();
