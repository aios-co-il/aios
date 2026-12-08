-- aios#1671 (20261208100000_carmen_voice_keeps_project_replies): claude_project_reply with
-- files checks each link without failing on its own regex (the old bound {1,2000} is over
-- PostgreSQL's 255 and raised "invalid repetition count(s)" on every call with a file). A
-- valid link reaches the request lookup; a bad or overlong link is refused by name. Nothing
-- is written, and the transaction is rolled back.
BEGIN;

DO $test$
DECLARE
  v_missing uuid := gen_random_uuid();
  v_message text;
BEGIN
  -- A valid audio link passes the check and fails only on the unknown request.
  BEGIN
    PERFORM public.claude_project_reply(v_missing, 'תשובה', ARRAY['https://example.com/voice.ogg']);
    RAISE EXCEPTION 'an unknown request must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%request % not found%' THEN
      RAISE EXCEPTION 'a valid link must reach the request lookup, got %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.claude_project_reply(v_missing, 'תשובה', ARRAY['http://example.com/a.ogg']);
    RAISE EXCEPTION 'an http link must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%is not an https link%' THEN
      RAISE EXCEPTION 'an http link must be refused by name, got %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.claude_project_reply(v_missing, 'תשובה', ARRAY['https://example.com/' || repeat('a', 2000)]);
    RAISE EXCEPTION 'an overlong link must be refused';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE '%longer than 2000 characters%' THEN
      RAISE EXCEPTION 'an overlong link must be refused by name, got %', v_message;
    END IF;
  END;

  RAISE NOTICE 'claude_project_reply_files: all checks passed';
END
$test$;

ROLLBACK;
