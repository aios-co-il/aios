-- The voice a project route's spoken WhatsApp answers use (David, 19.12 via Lilo).
--
-- carmen_project_routes.voice: the voice id carmen-project-reply speaks with; NULL keeps the
-- default text-to-speech voice. It names an OpenAI text-to-speech voice or one of Carmen's
-- ElevenLabs voices (_shared/carmen/voices/); an id the code does not know falls back to the
-- default, and the reply logs it.
-- claude_project_set_voice(route, voice): service role, so a project (Lilo) can switch its own
-- voice when David asks ("תשני את הקול לדלית"). An empty voice clears it.
--
-- Triggers fired: the route's updated_at trigger on UPDATE.
-- Rollback: DROP FUNCTION public.claude_project_set_voice(uuid, text);
--   ALTER TABLE public.carmen_project_routes DROP COLUMN voice;
ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS voice text;

ALTER TABLE public.carmen_project_routes
  DROP CONSTRAINT IF EXISTS carmen_project_routes_voice_chk;
ALTER TABLE public.carmen_project_routes
  ADD CONSTRAINT carmen_project_routes_voice_chk
  CHECK (voice IS NULL OR voice ~ '^[a-z][a-z0-9_]{1,31}$');

COMMENT ON COLUMN public.carmen_project_routes.voice IS
  'Voice id of the route''s spoken WhatsApp answers (OpenAI TTS or a Carmen ElevenLabs voice); NULL = default.';

-- Sets or clears the route's voice and returns it; raises when the route does not exist.
CREATE OR REPLACE FUNCTION public.claude_project_set_voice(
  p_route_id uuid,
  p_voice text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_voice text := nullif(lower(btrim(coalesce(p_voice, ''))), '');
  v_found boolean;
BEGIN
  UPDATE public.carmen_project_routes
  SET voice = v_voice
  WHERE id = p_route_id
  RETURNING true INTO v_found;
  IF v_found IS NULL THEN
    RAISE EXCEPTION 'claude_project_set_voice: route % not found', p_route_id;
  END IF;
  RETURN v_voice;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_project_set_voice(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_set_voice(uuid, text) TO service_role;
