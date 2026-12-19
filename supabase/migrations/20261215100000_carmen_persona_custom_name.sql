-- Per-user custom display name on carmen_persona_choices (one-brain T1a).
-- Lets each user set a personal display name (e.g. לילו) for themselves only
-- without changing the organization name or other users' surfaces.
-- No RLS, grant, or access changes: carmen_persona_choices is already scoped
-- to (tenant_id, user_id = auth.uid()).

ALTER TABLE public.carmen_persona_choices
  ADD COLUMN IF NOT EXISTS custom_display_name text;

ALTER TABLE public.carmen_persona_choices
  DROP CONSTRAINT IF EXISTS carmen_persona_choices_custom_name_chk;

ALTER TABLE public.carmen_persona_choices
  ADD CONSTRAINT carmen_persona_choices_custom_name_chk
  CHECK (
    custom_display_name IS NULL
    OR char_length(btrim(custom_display_name)) BETWEEN 1 AND 40
  );

COMMENT ON COLUMN public.carmen_persona_choices.custom_display_name IS
  'Optional per-user display name override for personal surfaces (one-brain T1a).';
