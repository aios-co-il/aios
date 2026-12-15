-- Dictation (transcribe-voice) on the org OpenAI key: only tenant members, and
-- at most a daily number of transcriptions per user. Read and written only by
-- the edge function through claim_voice_transcription (service role).
-- The quota is the user's across all their tenants (AIOS pays the org key), so
-- the key is (user_id, usage_date); tenant_id records the tenant of the first
-- claim that day.
CREATE TABLE IF NOT EXISTS public.voice_transcription_usage (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  usage_date date NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, usage_date)
);

-- No policies: clients never read or write usage; the service role bypasses RLS.
ALTER TABLE public.voice_transcription_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.voice_transcription_usage FROM PUBLIC, anon, authenticated;

-- Reserves one of the user's org-key transcriptions for today (UTC). The user
-- must be a tenant member; the day's row records the active tenant when they
-- are a member of it, else their oldest membership. Returns 'ok', 'no_tenant' (no membership) or 'limit' (today's
-- quota used up). The insert-or-increment is one statement, so concurrent
-- calls cannot pass the limit.
CREATE OR REPLACE FUNCTION public.claim_voice_transcription(p_user_id uuid, p_daily_limit integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_tenant uuid;
  v_count integer;
BEGIN
  IF p_user_id IS NULL OR p_daily_limit IS NULL OR p_daily_limit < 1 THEN
    RAISE EXCEPTION 'invalid_arguments';
  END IF;

  SELECT tu.tenant_id INTO v_tenant
  FROM tenant_users tu
  LEFT JOIN user_active_tenant uat
    ON uat.user_id = tu.user_id AND uat.tenant_id = tu.tenant_id
  WHERE tu.user_id = p_user_id
  ORDER BY (uat.tenant_id IS NOT NULL) DESC, tu.created_at, tu.tenant_id
  LIMIT 1;

  IF v_tenant IS NULL THEN
    RETURN 'no_tenant';
  END IF;

  INSERT INTO voice_transcription_usage AS u (tenant_id, user_id, usage_date, request_count)
  VALUES (v_tenant, p_user_id, (now() AT TIME ZONE 'utc')::date, 1)
  ON CONFLICT (user_id, usage_date) DO UPDATE
    SET request_count = u.request_count + 1, updated_at = now()
    WHERE u.request_count < p_daily_limit
  RETURNING u.request_count INTO v_count;

  IF v_count IS NULL THEN
    RETURN 'limit';
  END IF;
  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.claim_voice_transcription(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_voice_transcription(uuid, integer) TO service_role;
