-- 20261209090000_claude_project_voice_and_notify: claude_project_reply takes p_voice and the
-- 3-argument form still reaches the same checks; claude_project_notify refuses a route with no
-- WhatsApp request from its owner and is service-role only. Nothing is written, and the
-- transaction is rolled back.
BEGIN;

DO $test$
DECLARE
  v_missing uuid := gen_random_uuid();
  v_message text;
BEGIN
  BEGIN
    PERFORM public.claude_project_reply(v_missing, 'תשובה', '{}'::text[], true);
    RAISE EXCEPTION 'an unknown request must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%request % not found%' THEN
      RAISE EXCEPTION 'the voice form must reach the request lookup, got %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.claude_project_reply(v_missing, 'תשובה', '{}'::text[]);
    RAISE EXCEPTION 'an unknown request must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%request % not found%' THEN
      RAISE EXCEPTION 'the 3-argument form must reach the request lookup, got %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.claude_project_notify(v_missing, 'בדיקה', true);
    RAISE EXCEPTION 'a route without an owner request must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%has no WhatsApp request from its owner%' THEN
      RAISE EXCEPTION 'notify must refuse by name, got %', v_message;
    END IF;
  END;

  IF has_function_privilege('authenticated', 'public.claude_project_notify(uuid, text, boolean)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.claude_project_reply(uuid, text, text[], boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'claude_project_notify and claude_project_reply must be service-role only';
  END IF;

  RAISE NOTICE 'claude_project_voice_notify: all checks passed';
END
$test$;

ROLLBACK;
