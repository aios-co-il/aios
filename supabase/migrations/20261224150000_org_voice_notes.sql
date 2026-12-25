-- Voice answers for every organization on WhatsApp.
--
-- org_voice_note_usage:            how many voice notes AIOS spoke for an org each day (UTC). AIOS
--                                  pays for the speech, so send-manus-wa-voice stops at a daily
--                                  number per org; the written answer always goes.
-- claim_org_voice_note(...):       service role: reserves one of the org's notes for today.
-- tenant_claude_requests.voice_note: the message that fired the org's Claude was a voice note, so
--                                  its answer is spoken too (claude-byo-mcp whatsapp_reply).
--
-- Rollback: DROP FUNCTION public.claim_org_voice_note(uuid, integer);
--           DROP TABLE public.org_voice_note_usage;
--           ALTER TABLE public.tenant_claude_requests DROP COLUMN voice_note;

CREATE TABLE IF NOT EXISTS public.org_voice_note_usage (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  usage_date date NOT NULL,
  note_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, usage_date)
);

COMMENT ON TABLE public.org_voice_note_usage IS
  'WhatsApp voice notes AIOS spoke per organization and day (UTC), for the daily limit.';

-- No policies: clients never read or write usage; the service role bypasses RLS.
ALTER TABLE public.org_voice_note_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.org_voice_note_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.org_voice_note_usage TO service_role;

-- True when the org still had a note left today and one was taken. The insert-or-increment is one
-- statement, so concurrent calls cannot pass the limit.
CREATE OR REPLACE FUNCTION public.claim_org_voice_note(p_tenant_id uuid, p_daily_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_count integer;
BEGIN
  IF p_tenant_id IS NULL OR p_daily_limit IS NULL OR p_daily_limit < 1 THEN
    RAISE EXCEPTION 'invalid_arguments';
  END IF;

  INSERT INTO public.org_voice_note_usage AS u (tenant_id, usage_date, note_count)
  VALUES (p_tenant_id, (now() AT TIME ZONE 'utc')::date, 1)
  ON CONFLICT (tenant_id, usage_date) DO UPDATE
    SET note_count = u.note_count + 1, updated_at = now()
    WHERE u.note_count < p_daily_limit
  RETURNING u.note_count INTO v_count;

  RETURN v_count IS NOT NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claim_org_voice_note(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_org_voice_note(uuid, integer) TO service_role;

ALTER TABLE public.tenant_claude_requests
  ADD COLUMN IF NOT EXISTS voice_note boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.tenant_claude_requests.voice_note IS
  'The WhatsApp message was a voice note, so the answer is also sent as one.';
