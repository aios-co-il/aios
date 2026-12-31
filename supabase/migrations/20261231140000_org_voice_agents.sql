-- The voice agent of an org that calls on its own ElevenLabs account: which agent in that account
-- takes the app's live calls, and the id each of the app's voices has there.
--
-- Written only by the edge function org-voice-agent, after it checked that the caller is a super
-- admin; read by carmen-realtime-session for an org whose org_ai_keys.key_source is 'org'. No row:
-- the org has no agent, and its calls use an OpenAI voice, as before.
--
-- Access (new table): a super admin reads it, for the keys screen. No client writes it, and
-- members and anonymous callers see nothing. The account's key is not here.
--
-- Trigger fired: trg_org_voice_agents_updated_at (new).
-- Rollback: DROP TABLE public.org_voice_agents;

CREATE TABLE IF NOT EXISTS public.org_voice_agents (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  agent_id text NOT NULL,
  voices jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(voices) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.org_voice_agents IS
  'The ElevenLabs agent in an org''s own account that takes its app calls. Written by org-voice-agent only.';
COMMENT ON COLUMN public.org_voice_agents.voices IS
  'The app''s voice key (elevenlabs-voices.ts) to the voice id in the org''s account.';

DROP TRIGGER IF EXISTS trg_org_voice_agents_updated_at ON public.org_voice_agents;
CREATE TRIGGER trg_org_voice_agents_updated_at
  BEFORE UPDATE ON public.org_voice_agents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.org_voice_agents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.org_voice_agents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.org_voice_agents TO authenticated;
GRANT ALL ON public.org_voice_agents TO service_role;

-- Only a super admin sees which org has an agent; there is no write policy.
DROP POLICY IF EXISTS org_voice_agents_read ON public.org_voice_agents;
CREATE POLICY org_voice_agents_read
  ON public.org_voice_agents
  FOR SELECT TO authenticated
  USING (public.is_super_admin((SELECT auth.uid())));
