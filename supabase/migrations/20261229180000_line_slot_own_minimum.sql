-- A sender's own minimum gap also holds against the line's previous message.
-- Before, only the previous sender's gap counted: a broadcast set to 20 seconds
-- could leave 6 seconds after a single message sent with a shorter gap.

-- When the line's latest reserved send leaves; null until its next reservation.
ALTER TABLE public.whatsapp_line_pacing
  ADD COLUMN IF NOT EXISTS last_send_at timestamptz;

-- Reserves the line's next send and returns how many milliseconds to wait for
-- it, at least p_min_gap_seconds after the previous send and with a random gap
-- after it. Null, with nothing reserved, when the wait would be longer than
-- p_max_wait_ms.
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
  v_last timestamptz;
  v_wait_ms integer;
  v_gap numeric := p_min_gap_seconds
    + random()::numeric * greatest(p_max_gap_seconds - p_min_gap_seconds, 0);
BEGIN
  INSERT INTO public.whatsapp_line_pacing (integration_id, next_send_at)
  VALUES (p_integration_id, clock_timestamp())
  ON CONFLICT (integration_id) DO NOTHING;

  SELECT next_send_at, last_send_at INTO v_slot, v_last
  FROM public.whatsapp_line_pacing
  WHERE integration_id = p_integration_id
  FOR UPDATE;

  -- greatest() ignores the null of a line with no recorded send.
  v_slot := greatest(
    v_slot,
    v_last + make_interval(secs => p_min_gap_seconds),
    clock_timestamp()
  );
  v_wait_ms := ceil(extract(epoch FROM v_slot - clock_timestamp()) * 1000);
  IF v_wait_ms > p_max_wait_ms THEN
    RETURN NULL;
  END IF;

  UPDATE public.whatsapp_line_pacing
  SET next_send_at = v_slot + make_interval(secs => v_gap),
      last_send_at = v_slot
  WHERE integration_id = p_integration_id;
  RETURN greatest(v_wait_ms, 0);
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_line_send_slot(uuid, numeric, numeric, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_line_send_slot(uuid, numeric, numeric, integer)
  TO service_role;
