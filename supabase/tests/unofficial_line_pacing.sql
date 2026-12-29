-- The gap between two sends of an unofficial WhatsApp line
-- (20261229160000_unofficial_line_pacing), on a synthetic line inside one
-- transaction that is rolled back.
BEGIN;
DO $test$
DECLARE
  v_line text := 'qa:' || gen_random_uuid();
  v_before timestamptz;
  v_after timestamptz;
  v_gap numeric;
  v_gaps numeric[] := '{}';
BEGIN
  IF public.reserve_unofficial_line_send(v_line, 1000) <> 0 THEN
    RAISE EXCEPTION 'an idle line must send at once';
  END IF;
  SELECT next_send_at INTO v_before FROM public.unofficial_line_pacing WHERE line_key = v_line;
  IF public.reserve_unofficial_line_send(v_line, 1000) IS NOT NULL THEN
    RAISE EXCEPTION 'a wait past the limit must be refused';
  END IF;
  SELECT next_send_at INTO v_after FROM public.unofficial_line_pacing WHERE line_key = v_line;
  IF v_after <> v_before THEN
    RAISE EXCEPTION 'a refused wait must reserve nothing';
  END IF;

  FOR i IN 1..20 LOOP
    v_before := v_after;
    PERFORM public.reserve_unofficial_line_send(v_line, 3600000);
    SELECT next_send_at INTO v_after FROM public.unofficial_line_pacing WHERE line_key = v_line;
    v_gap := extract(epoch FROM v_after - v_before);
    IF v_gap < 5 OR v_gap > 20 THEN
      RAISE EXCEPTION 'gap % is outside 5 to 20 seconds', v_gap;
    END IF;
    v_gaps := v_gaps || round(v_gap, 1);
  END LOOP;
  IF (SELECT count(DISTINCT g) FROM unnest(v_gaps) g) < 5 THEN
    RAISE EXCEPTION 'gaps are not varied: %', v_gaps;
  END IF;
  IF public.reserve_unofficial_line_send(v_line || ':other', 0) <> 0 THEN
    RAISE EXCEPTION 'lines must not wait for each other';
  END IF;

  IF has_function_privilege('authenticated',
      'public.reserve_unofficial_line_send(text, integer)', 'EXECUTE')
    OR has_function_privilege('anon',
      'public.reserve_unofficial_line_send(text, integer)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'public.unofficial_line_pacing', 'SELECT') THEN
    RAISE EXCEPTION 'only the service role may use the line times';
  END IF;
END;
$test$;
ROLLBACK;
