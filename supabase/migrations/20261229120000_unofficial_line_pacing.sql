-- A random gap between any two messages of an unofficial WhatsApp line that has
-- no queue of its own (Green API). Every edge function's fetch reserves the
-- line's next send here (_shared/line-pacing).

-- When each line may send next. The key names the provider's line and not an
-- org's row, since two connections of one phone must share the gap; it holds
-- no org data. Written only by reserve_unofficial_line_send.
CREATE TABLE IF NOT EXISTS public.unofficial_line_pacing (
  line_key text PRIMARY KEY,
  next_send_at timestamptz NOT NULL
);
ALTER TABLE public.unofficial_line_pacing ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unofficial_line_pacing FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.unofficial_line_pacing TO service_role;

-- Reserves the line's next send and returns how many milliseconds to wait for
-- it, keeping 5 to 20 random seconds after it. Null, with nothing reserved,
-- when the wait would be longer than p_max_wait_ms.
CREATE OR REPLACE FUNCTION public.reserve_unofficial_line_send(
  p_line_key text,
  p_max_wait_ms integer
) RETURNS integer
  LANGUAGE plpgsql
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
DECLARE
  v_slot timestamptz;
  v_wait_ms integer;
BEGIN
  INSERT INTO public.unofficial_line_pacing (line_key, next_send_at)
  VALUES (p_line_key, clock_timestamp())
  ON CONFLICT (line_key) DO NOTHING;

  SELECT next_send_at INTO v_slot
  FROM public.unofficial_line_pacing
  WHERE line_key = p_line_key
  FOR UPDATE;

  v_slot := greatest(v_slot, clock_timestamp());
  v_wait_ms := greatest(ceil(extract(epoch FROM v_slot - clock_timestamp()) * 1000), 0);
  IF v_wait_ms > p_max_wait_ms THEN
    RETURN NULL;
  END IF;

  UPDATE public.unofficial_line_pacing
  SET next_send_at = v_slot + make_interval(secs => 5 + random() * 15)
  WHERE line_key = p_line_key;
  RETURN v_wait_ms;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_unofficial_line_send(text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_unofficial_line_send(text, integer)
  TO service_role;
