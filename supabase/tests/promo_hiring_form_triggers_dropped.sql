-- The temporary Promo hiring-form triggers and functions are gone after all migrations.
DO $test$
BEGIN
  IF to_regprocedure('public.maan_hiring_form_set_agency()') IS NOT NULL THEN
    RAISE EXCEPTION 'maan_hiring_form_set_agency() still exists';
  END IF;
  IF to_regprocedure('public.maan_hiring_form_add_tag()') IS NOT NULL THEN
    RAISE EXCEPTION 'maan_hiring_form_add_tag() still exists';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.leads'::regclass AND tgname LIKE 'trg_maan_hiring_form_%'
  ) THEN
    RAISE EXCEPTION 'a trg_maan_hiring_form_* trigger is still on public.leads';
  END IF;
END
$test$;
