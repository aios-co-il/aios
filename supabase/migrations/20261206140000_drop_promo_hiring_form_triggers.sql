-- Removes the temporary Promo hiring-form fix that was applied directly on
-- Production on 2026-11-30 (stub versions 20261130102120, 20261130103616,
-- 20261130104527). Flows e2f32644… and af63d893… now add the tag and the agency
-- with the add_lead_tag / assign_agency actions, and sync-facebook-leads fills
-- name and phone from the form's saved field_mappings, so the triggers only
-- repeated that work.
--
-- None of these objects were ever created by a repo migration: on Staging and
-- Preview branches the statements find nothing and do nothing.

DROP TRIGGER IF EXISTS trg_maan_hiring_form_add_tag ON public.leads;
DROP TRIGGER IF EXISTS trg_maan_hiring_form_set_agency ON public.leads;

DROP FUNCTION IF EXISTS public.maan_hiring_form_add_tag();
DROP FUNCTION IF EXISTS public.maan_hiring_form_set_agency();
