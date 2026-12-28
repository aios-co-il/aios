-- Paced list sends: one send at a time per WhatsApp line with a random gap, a
-- daily cap per line for list sends, and one claim per recipient so two
-- overlapping dispatch runs never message the same person twice.

-- List sends set this; the other broadcasts leave it null and have no line cap.
ALTER TABLE public.broadcasts
  ADD COLUMN IF NOT EXISTS line_daily_cap integer CHECK (line_daily_cap > 0);
COMMENT ON COLUMN public.broadcasts.line_daily_cap IS
  'Messages all broadcasts together may send from this line in a day that starts at 08:00 Israel time; null = no line cap';

-- When each line may send next. Written only by reserve_line_send_slot.
CREATE TABLE IF NOT EXISTS public.whatsapp_line_pacing (
  integration_id uuid PRIMARY KEY
    REFERENCES public.tenant_integrations(id) ON DELETE CASCADE,
  next_send_at timestamptz NOT NULL
);
ALTER TABLE public.whatsapp_line_pacing ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_line_pacing FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_line_pacing TO service_role;

-- Reserves the line's next send and returns how many milliseconds to wait for
-- it, keeping a random gap after it. Null, with nothing reserved, when the wait
-- would be longer than p_max_wait_ms.
CREATE OR REPLACE FUNCTION public.reserve_line_send_slot(
  p_integration_id uuid,
  p_min_gap_seconds numeric,
  p_max_gap_seconds numeric,
  p_max_wait_ms integer
) RETURNS integer
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
DECLARE
  v_slot timestamptz;
  v_wait_ms integer;
  v_gap numeric := p_min_gap_seconds
    + random()::numeric * greatest(p_max_gap_seconds - p_min_gap_seconds, 0);
BEGIN
  INSERT INTO public.whatsapp_line_pacing (integration_id, next_send_at)
  VALUES (p_integration_id, clock_timestamp())
  ON CONFLICT (integration_id) DO NOTHING;

  SELECT next_send_at INTO v_slot
  FROM public.whatsapp_line_pacing
  WHERE integration_id = p_integration_id
  FOR UPDATE;

  v_slot := greatest(v_slot, clock_timestamp());
  v_wait_ms := ceil(extract(epoch FROM v_slot - clock_timestamp()) * 1000);
  IF v_wait_ms > p_max_wait_ms THEN
    RETURN NULL;
  END IF;

  UPDATE public.whatsapp_line_pacing
  SET next_send_at = v_slot + make_interval(secs => v_gap)
  WHERE integration_id = p_integration_id;
  RETURN greatest(v_wait_ms, 0);
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_line_send_slot(uuid, numeric, numeric, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_line_send_slot(uuid, numeric, numeric, integer)
  TO service_role;

-- Broadcast messages that left the line, or are leaving it, since 08:00 Israel
-- time: a capped list goes on in the morning and not at midnight.
CREATE OR REPLACE FUNCTION public.broadcast_line_sent_today(p_integration_id uuid)
  RETURNS bigint
  LANGUAGE sql
  STABLE
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
  WITH line_day AS (
    SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Jerusalem' - interval '8 hours')
      + interval '8 hours') AT TIME ZONE 'Asia/Jerusalem' AS started_at
  )
  SELECT count(*)
  FROM line_day d
  JOIN public.broadcasts b ON b.integration_id = p_integration_id
    AND (b.completed_at IS NULL OR b.completed_at >= d.started_at)
  JOIN public.broadcast_recipients r ON r.broadcast_id = b.id
  WHERE r.sent_at >= d.started_at
    OR (r.status = 'pending' AND r.attempts > 0);
$$;
REVOKE ALL ON FUNCTION public.broadcast_line_sent_today(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.broadcast_line_sent_today(uuid) TO service_role;

-- Phones that got this exact text from the org's line in the last 30 days, by a
-- broadcast or by an agent's single send. p_include_waiting adds the ones about
-- to get it: a list still sending, or a single send waiting for approval.
CREATE OR REPLACE FUNCTION public.line_text_recipients(
  p_tenant_id uuid,
  p_integration_id uuid,
  p_text text,
  p_include_waiting boolean,
  p_except_broadcast_id uuid DEFAULT NULL
) RETURNS TABLE (phone text)
  LANGUAGE sql
  STABLE
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
  SELECT r.phone
  FROM public.broadcasts b
  JOIN public.broadcast_recipients r ON r.broadcast_id = b.id
  WHERE b.tenant_id = p_tenant_id
    AND b.integration_id = p_integration_id
    AND b.body_text = p_text
    AND b.created_at >= now() - interval '30 days'
    AND b.id IS DISTINCT FROM p_except_broadcast_id
    AND r.phone IS NOT NULL
    AND (
      r.status IN ('sent', 'delivered', 'read')
      OR (r.status = 'pending' AND r.attempts > 0)
      -- The message may have gone out, or waits in the gateway's own queue.
      OR r.error IN ('send_outcome_unknown', 'queued_at_gateway')
      OR (p_include_waiting AND r.status = 'pending' AND b.status = 'sending')
    )
  UNION
  SELECT q.tool_input ->> 'phone'
  FROM public.agent_approval_queue q
  WHERE q.tenant_id = p_tenant_id
    AND q.tool_name = 'send_whatsapp_via_gateway'
    AND q.tool_input ->> 'message' = p_text
    AND coalesce(q.tool_input ->> 'integrationId', '') IN ('', p_integration_id::text)
    AND q.created_at >= now() - interval '30 days'
    AND q.tool_input ->> 'phone' IS NOT NULL
    AND (
      q.status IN ('executed', 'executing')
      OR (p_include_waiting AND q.status = 'pending' AND q.expires_at > now())
    );
$$;
REVOKE ALL ON FUNCTION public.line_text_recipients(uuid, uuid, text, boolean, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.line_text_recipients(uuid, uuid, text, boolean, uuid)
  TO service_role;

-- Claims the broadcast's next recipient for one send (attempts goes from 0 to
-- 1); no row when the broadcast stopped, nobody is left, or its line reached
-- the daily cap. A list send also skips people who got the same text meanwhile.
CREATE OR REPLACE FUNCTION public.claim_broadcast_recipient(p_broadcast_id uuid)
  RETURNS SETOF public.broadcast_recipients
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
DECLARE
  b public.broadcasts;
BEGIN
  SELECT * INTO b FROM public.broadcasts
  WHERE id = p_broadcast_id AND status = 'sending';
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- A run that died mid-send: the message may have gone out, so never resend it.
  UPDATE public.broadcast_recipients r
  SET status = 'failed', error = 'send_outcome_unknown'
  WHERE r.broadcast_id = b.id
    AND r.status = 'pending'
    AND r.attempts > 0
    AND r.updated_at < now() - interval '10 minutes';

  IF b.line_daily_cap IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended('broadcast_line:' || b.integration_id::text, 0)
    );
    IF public.broadcast_line_sent_today(b.integration_id) >= b.line_daily_cap THEN
      RETURN;
    END IF;
    UPDATE public.broadcast_recipients r
    SET status = 'skipped', error = 'already_sent'
    FROM public.line_text_recipients(
      b.tenant_id, b.integration_id, b.body_text, false, b.id
    ) got
    WHERE r.broadcast_id = b.id
      AND r.status = 'pending'
      AND r.attempts = 0
      AND public.phone_match_key(r.phone) = public.phone_match_key(got.phone);
  END IF;

  RETURN QUERY
  UPDATE public.broadcast_recipients r
  SET attempts = 1
  WHERE r.id = (
    SELECT p.id FROM public.broadcast_recipients p
    WHERE p.broadcast_id = b.id AND p.status = 'pending' AND p.attempts = 0
    ORDER BY p.created_at, p.id
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING r.*;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_broadcast_recipient(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_broadcast_recipient(uuid) TO service_role;

-- Dispatch candidates (20261021120000), now without list sends whose line
-- reached its daily cap: they wait for the morning and leave the window free.
CREATE OR REPLACE FUNCTION public.broadcast_dispatch_candidates(p_limit integer)
  RETURNS SETOF public.broadcasts
  LANGUAGE sql
  STABLE
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
  SELECT b.*
  FROM public.broadcasts b
  WHERE b.status = 'sending'
    AND EXISTS (
      SELECT 1 FROM public.broadcast_recipients r
      WHERE r.broadcast_id = b.id AND r.status = 'pending'
    )
    AND (
      SELECT count(*) FROM public.broadcast_recipients r
      WHERE r.broadcast_id = b.id
        AND r.sent_at >= (date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')
    ) < coalesce(b.daily_cap, 300)
    AND (
      b.line_daily_cap IS NULL
      OR public.broadcast_line_sent_today(b.integration_id) < b.line_daily_cap
    )
  ORDER BY b.started_at ASC NULLS LAST
  LIMIT greatest(p_limit, 0);
$$;
REVOKE ALL ON FUNCTION public.broadcast_dispatch_candidates(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.broadcast_dispatch_candidates(integer) TO service_role;
