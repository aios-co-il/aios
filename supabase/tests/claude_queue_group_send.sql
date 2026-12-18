-- claude_queue_group_send_as_david (retired in 20261214190000): still
-- service-role only, and it queues nothing. Runs inside a rolled-back
-- transaction.
BEGIN;
DO $test$
DECLARE
  v_before bigint;
  v_raised boolean := false;
BEGIN
  IF has_function_privilege('anon', 'public.claude_queue_group_send_as_david(text, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claude_queue_group_send_as_david(text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'grants: members must not call the group-send RPC';
  END IF;

  SELECT count(*) INTO v_before FROM public.agent_approval_queue;
  BEGIN
    PERFORM public.claude_queue_group_send_as_david('120363000000000000@g.us', 'test', 'sql-test');
  EXCEPTION WHEN raise_exception THEN
    -- The old body also raised for an unknown group; only the retired one says so.
    v_raised := SQLERRM LIKE '%is retired%';
  END;
  IF NOT v_raised THEN
    RAISE EXCEPTION 'retired RPC must raise its retired message';
  END IF;
  IF (SELECT count(*) FROM public.agent_approval_queue) <> v_before THEN
    RAISE EXCEPTION 'retired RPC must not queue anything';
  END IF;
END
$test$;
ROLLBACK;
