-- One setting per org: whose AI keys it runs on, for the app, WhatsApp, the chat and the agents.
--
-- org_ai_keys.key_source: 'aios' = AIOS's own keys (MarketingCaptain's), and AIOS pays;
--                         'org'  = the org's own keys (its `llm` integration), never AIOS's.
-- No row: nobody chose yet, and the org works as it did before this setting.
--
-- Access: members read their org's choice; only a super admin writes it, since AIOS pays for
-- 'aios'. The keys themselves are not here and are read by the edge functions alone.
--
-- Replaces org_key_trials (a running trial becomes 'aios', with no end date and no daily limits)
-- and settings.speech_keys = 'org' of the `llm` integration (becomes 'org'). Functions already
-- running keep reading org_key_trials until they are redeployed, so it is dropped in a later
-- migration.
--
-- Trigger fired: trg_org_ai_keys_updated_at (new).
-- Rollback: DROP TABLE public.org_ai_keys;

CREATE TABLE IF NOT EXISTS public.org_ai_keys (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  key_source text NOT NULL CHECK (key_source IN ('aios', 'org')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.org_ai_keys IS
  'Whose AI keys an org runs on: aios (AIOS pays) or org (its own llm integration). No row: not chosen.';

DROP TRIGGER IF EXISTS trg_org_ai_keys_updated_at ON public.org_ai_keys;
CREATE TRIGGER trg_org_ai_keys_updated_at
  BEFORE UPDATE ON public.org_ai_keys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.org_ai_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.org_ai_keys FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.org_ai_keys TO authenticated;
GRANT ALL ON public.org_ai_keys TO service_role;

-- A member reads their org's choice; a super admin reads every org's.
DROP POLICY IF EXISTS org_ai_keys_read ON public.org_ai_keys;
CREATE POLICY org_ai_keys_read
  ON public.org_ai_keys
  FOR SELECT TO authenticated
  USING (public.user_is_tenant_member(tenant_id) OR public.is_super_admin((SELECT auth.uid())));

-- Only a super admin makes the first choice for an org.
DROP POLICY IF EXISTS org_ai_keys_choose ON public.org_ai_keys;
CREATE POLICY org_ai_keys_choose
  ON public.org_ai_keys
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin((SELECT auth.uid())));

-- Only a super admin changes it.
DROP POLICY IF EXISTS org_ai_keys_change ON public.org_ai_keys;
CREATE POLICY org_ai_keys_change
  ON public.org_ai_keys
  FOR UPDATE TO authenticated
  USING (public.is_super_admin((SELECT auth.uid())))
  WITH CHECK (public.is_super_admin((SELECT auth.uid())));

-- An org that chose its own speech keys pays for itself: this wins over a trial.
INSERT INTO public.org_ai_keys (tenant_id, key_source)
SELECT DISTINCT tenant_id, 'org'
FROM public.tenant_integrations
WHERE integration_type = 'llm'
  AND is_active
  AND tenant_id IS NOT NULL
  AND settings ->> 'speech_keys' = 'org'
ON CONFLICT (tenant_id) DO NOTHING;

-- An org on a running trial stays on AIOS's keys.
INSERT INTO public.org_ai_keys (tenant_id, key_source)
SELECT tenant_id, 'aios'
FROM public.org_key_trials
WHERE expires_at > now()
ON CONFLICT (tenant_id) DO NOTHING;
