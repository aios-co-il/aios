-- One setting per org: whose AI keys it runs on, for the app, WhatsApp, the chat and the agents.
--
-- org_ai_keys.key_source: 'aios' = AIOS's own keys (MarketingCaptain's), and AIOS pays;
--                         'org'  = the org's own keys (its `llm` integration), never AIOS's.
-- No row: nobody chose yet, and the org works as it did before this setting.
--
-- chats_per_day, read_alouds_per_day: how many app chat turns and read-alouds a day (UTC) the org
-- gets on AIOS's keys, counted by claim_org_ai_key_use in org_key_trial_usage; null = no limit.
--
-- Access: members read their org's choice; only a super admin writes it, since AIOS pays for
-- 'aios'. The keys themselves are not here and are read by the edge functions alone.
--
-- Replaces org_key_trials (a running trial becomes 'aios', with no end date and its daily limits
-- for the app chat and read-aloud; calls get none) and settings.speech_keys = 'org' of the `llm`
-- integration (becomes 'org'). Functions already running keep reading org_key_trials until they
-- are redeployed, so it is dropped in a later migration.
--
-- Trigger fired: trg_org_ai_keys_updated_at (new).
-- Rollback: DROP FUNCTION public.claim_org_ai_key_use(uuid, text); DROP TABLE public.org_ai_keys;

CREATE TABLE IF NOT EXISTS public.org_ai_keys (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  key_source text NOT NULL CHECK (key_source IN ('aios', 'org')),
  chats_per_day integer CHECK (chats_per_day >= 0),
  read_alouds_per_day integer CHECK (read_alouds_per_day >= 0),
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

-- Takes one use for today ('chat' or 'speech') and says whether the org may still run it on AIOS's
-- keys. An org with no limit is not counted. The caller checks the user's membership first. The
-- insert-or-increment is one statement, so concurrent calls cannot pass the limit.
CREATE OR REPLACE FUNCTION public.claim_org_ai_key_use(p_tenant_id uuid, p_use text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_limit integer;
  v_count integer;
BEGIN
  IF p_tenant_id IS NULL OR p_use IS NULL OR p_use NOT IN ('chat', 'speech') THEN
    RAISE EXCEPTION 'invalid_arguments';
  END IF;
  SELECT CASE p_use WHEN 'chat' THEN k.chats_per_day ELSE k.read_alouds_per_day END INTO v_limit
  FROM public.org_ai_keys k
  WHERE k.tenant_id = p_tenant_id AND k.key_source = 'aios';
  IF v_limit IS NULL THEN
    RETURN true;
  END IF;
  IF v_limit < 1 THEN
    RETURN false;
  END IF;

  INSERT INTO public.org_key_trial_usage AS u (tenant_id, usage_date, use_kind, use_count)
  VALUES (p_tenant_id, (now() AT TIME ZONE 'utc')::date, p_use, 1)
  ON CONFLICT (tenant_id, usage_date, use_kind) DO UPDATE
    SET use_count = u.use_count + 1, updated_at = now()
    WHERE u.use_count < v_limit
  RETURNING u.use_count INTO v_count;
  RETURN v_count IS NOT NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claim_org_ai_key_use(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_org_ai_key_use(uuid, text) TO service_role;

-- An org that chose its own speech keys pays for itself: this wins over a trial.
INSERT INTO public.org_ai_keys (tenant_id, key_source)
SELECT DISTINCT tenant_id, 'org'
FROM public.tenant_integrations
WHERE integration_type = 'llm'
  AND is_active
  AND tenant_id IS NOT NULL
  AND settings ->> 'speech_keys' = 'org'
ON CONFLICT (tenant_id) DO NOTHING;

-- An org on a running trial stays on AIOS's keys, with the trial's chat and read-aloud limits.
INSERT INTO public.org_ai_keys (tenant_id, key_source, chats_per_day, read_alouds_per_day)
SELECT tenant_id, 'aios', chats_per_day, speech_per_day
FROM public.org_key_trials
WHERE expires_at > now()
ON CONFLICT (tenant_id) DO NOTHING;
