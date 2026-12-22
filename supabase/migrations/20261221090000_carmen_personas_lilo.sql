-- לילו becomes a built-in character of her own, next to Carmen, the Mini Me
-- and AIOS, so a user can switch between them and an org can edit her.
-- Only the allowed built-in keys change; RLS, grants and every other check
-- stay as they are. Safe to re-run.

ALTER TABLE public.carmen_personas
  DROP CONSTRAINT IF EXISTS carmen_personas_builtin_chk;
ALTER TABLE public.carmen_personas
  ADD CONSTRAINT carmen_personas_builtin_chk
  CHECK (builtin_key IS NULL OR builtin_key IN ('carmen', 'lilo', 'minime', 'aios'));
