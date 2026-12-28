-- A time-limited trial of the app on AIOS's own AI keys, for one org at a time.
--
-- org_key_trials:       the orgs whose members may use AIOS's OpenAI and ElevenLabs keys in the
--                       app, until when, and how much a day. No row (every org by default) or a
--                       past expires_at: the org runs on its own keys, as before.
-- org_key_trial_usage:  what an org used of its trial each day (UTC).
-- claim_org_key_trial:  service role: takes one use for today, for a member of the org only.
--
-- The trial ends by itself at expires_at. To end it earlier:
--   UPDATE public.org_key_trials SET expires_at = now() WHERE tenant_id = '<org>';
--
-- Rollback: DROP FUNCTION public.claim_org_key_trial(uuid, text, uuid);
--           DROP TABLE public.org_key_trial_usage; DROP TABLE public.org_key_trials;

CREATE TABLE IF NOT EXISTS public.org_key_trials (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  chats_per_day integer NOT NULL DEFAULT 100 CHECK (chats_per_day >= 0),
  calls_per_day integer NOT NULL DEFAULT 10 CHECK (calls_per_day >= 0),
  speech_per_day integer NOT NULL DEFAULT 100 CHECK (speech_per_day >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.org_key_trials IS
  'Orgs trying the app on AIOS''s own AI keys: until when, and the daily limits.';

CREATE TABLE IF NOT EXISTS public.org_key_trial_usage (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  usage_date date NOT NULL,
  use_kind text NOT NULL CHECK (use_kind IN ('chat', 'call', 'speech')),
  use_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, usage_date, use_kind)
);

COMMENT ON TABLE public.org_key_trial_usage IS
  'Uses of an org''s key trial per day (UTC) and kind, for the daily limits.';

-- No policies: clients never read or write either table; the service role bypasses RLS.
ALTER TABLE public.org_key_trials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_key_trial_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.org_key_trials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.org_key_trial_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.org_key_trials TO service_role;
GRANT ALL ON public.org_key_trial_usage TO service_role;

-- Takes one use of p_use ('chat', 'call' or 'speech') from the org's trial for today and returns
-- the org, or NULL when the user is not a member, the org has no running trial, or today's limit
-- is used up. Without p_tenant_id the org is the user's active one. The insert-or-increment is one
-- statement, so concurrent calls cannot pass the limit.
CREATE OR REPLACE FUNCTION public.claim_org_key_trial(p_user_id uuid, p_use text, p_tenant_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_tenant uuid;
  v_limit integer;
  v_count integer;
BEGIN
  IF p_user_id IS NULL OR p_use IS NULL OR p_use NOT IN ('chat', 'call', 'speech') THEN
    RAISE EXCEPTION 'invalid_arguments';
  END IF;

  SELECT tu.tenant_id INTO v_tenant
  FROM public.tenant_users tu
  WHERE tu.user_id = p_user_id
    AND tu.tenant_id = COALESCE(
      p_tenant_id,
      (SELECT uat.tenant_id FROM public.user_active_tenant uat WHERE uat.user_id = p_user_id)
    )
  LIMIT 1;

  SELECT CASE p_use
      WHEN 'chat' THEN t.chats_per_day
      WHEN 'call' THEN t.calls_per_day
      ELSE t.speech_per_day
    END INTO v_limit
  FROM public.org_key_trials t
  WHERE t.tenant_id = v_tenant AND t.expires_at > now();

  IF v_limit IS NULL OR v_limit < 1 THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.org_key_trial_usage AS u (tenant_id, usage_date, use_kind, use_count)
  VALUES (v_tenant, (now() AT TIME ZONE 'utc')::date, p_use, 1)
  ON CONFLICT (tenant_id, usage_date, use_kind) DO UPDATE
    SET use_count = u.use_count + 1, updated_at = now()
    WHERE u.use_count < v_limit
  RETURNING u.use_count INTO v_count;

  RETURN CASE WHEN v_count IS NULL THEN NULL ELSE v_tenant END;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claim_org_key_trial(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_org_key_trial(uuid, text, uuid) TO service_role;

-- The first trial: one org, seven days from the day this reaches the environment.
INSERT INTO public.org_key_trials (tenant_id, expires_at)
SELECT id, now() + interval '7 days'
FROM public.tenants
WHERE id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d'
ON CONFLICT (tenant_id) DO NOTHING;
