-- Characters made from a description (21.12): a created character keeps the
-- picture it was made from and one picture per role skin, generated in its
-- style. Pictures live in the private entity-attachments bucket under the
-- character's own org (`<tenant>/agent-avatars/personas/...`), which the
-- existing bucket policy scopes to that org's members. Generations are capped
-- per org per day, counted in carmen_persona_image_runs.
-- No RLS policy or grant on carmen_personas changes.

ALTER TABLE public.carmen_personas
  ADD COLUMN IF NOT EXISTS image_path text,
  ADD COLUMN IF NOT EXISTS skin_paths jsonb NOT NULL DEFAULT '{}'::jsonb;

-- A character's pictures sit in its own org's folder, never another org's.
ALTER TABLE public.carmen_personas
  DROP CONSTRAINT IF EXISTS carmen_personas_image_path_chk;
ALTER TABLE public.carmen_personas
  ADD CONSTRAINT carmen_personas_image_path_chk
  CHECK (
    image_path IS NULL
    OR (image_path LIKE tenant_id::text || '/agent-avatars/personas/%'
        AND image_path NOT LIKE '%..%')
  );

-- Role slug -> storage path, made by carmen-persona-image; every path in the
-- character's own org folder, like image_path, whoever writes the row.
ALTER TABLE public.carmen_personas
  DROP CONSTRAINT IF EXISTS carmen_personas_skin_paths_chk;
ALTER TABLE public.carmen_personas
  ADD CONSTRAINT carmen_personas_skin_paths_chk
  CHECK (
    jsonb_typeof(skin_paths) = 'object'
    AND NOT jsonb_path_exists(
      skin_paths,
      '$.* ? (@.type() != "string" || !(@ starts with $folder) || @ like_regex "\\.\\.")',
      jsonb_build_object('folder', tenant_id::text || '/agent-avatars/personas/')
    )
  );

COMMENT ON COLUMN public.carmen_personas.image_path IS
  'The picture a created character was made from (entity-attachments, under its org).';
COMMENT ON COLUMN public.carmen_personas.skin_paths IS
  'Role skin slug -> picture path, generated from image_path by carmen-persona-image.';

CREATE TABLE IF NOT EXISTS public.carmen_persona_image_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT carmen_persona_image_runs_kind_chk
    CHECK (kind IN ('draft', 'skins'))
);

CREATE INDEX IF NOT EXISTS carmen_persona_image_runs_tenant_idx
  ON public.carmen_persona_image_runs (tenant_id, kind, created_at);

COMMENT ON TABLE public.carmen_persona_image_runs IS
  'One row per character-picture generation, for the per-org daily cap; service role only.';

-- Service role only: no policy, so signed-in users neither read nor write it.
ALTER TABLE public.carmen_persona_image_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.carmen_persona_image_runs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.carmen_persona_image_runs TO service_role;

-- Records one generation for the org when it has fewer than p_cap of that kind
-- in the last day; one at a time per org, so two calls cannot both take the last slot.
CREATE OR REPLACE FUNCTION public.claim_carmen_persona_image_run(
  p_tenant_id uuid,
  p_user_id uuid,
  p_kind text,
  p_cap integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_used integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('carmen_persona_image_runs:' || p_tenant_id::text));
  SELECT count(*) INTO v_used
  FROM public.carmen_persona_image_runs
  WHERE tenant_id = p_tenant_id
    AND kind = p_kind
    AND created_at > now() - interval '1 day';
  IF v_used >= p_cap THEN
    RAISE NOTICE 'carmen persona image cap reached for tenant % (%)', p_tenant_id, p_kind;
    RETURN false;
  END IF;
  INSERT INTO public.carmen_persona_image_runs (tenant_id, user_id, kind)
  VALUES (p_tenant_id, p_user_id, p_kind);
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claim_carmen_persona_image_run(uuid, uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_carmen_persona_image_run(uuid, uuid, text, integer)
  TO service_role;
