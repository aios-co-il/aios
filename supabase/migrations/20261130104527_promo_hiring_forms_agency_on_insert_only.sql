-- No-op stub: this version was applied directly on Production on 2026-11-30 as a
-- temporary fix (Promo hiring forms: maan_hiring_form_set_agency / _add_tag and
-- their triggers on public.leads). The file keeps the migration history in sync
-- so the Production deploy runs. The flow actions add_lead_tag / assign_agency
-- replace that fix; a later migration drops it once the flows use them.
SELECT 1;
