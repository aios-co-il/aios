-- claude_queue_group_send_as_david (20261213150000): only the service role
-- may queue a group send for David's approval. Read-only checks inside a
-- transaction that is rolled back.
BEGIN;
DO $test$
BEGIN
  IF has_function_privilege('anon', 'public.claude_queue_group_send_as_david(text, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claude_queue_group_send_as_david(text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'grants: members must not queue sends in David''s name';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.claude_queue_group_send_as_david(text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'grants: the service role must queue sends';
  END IF;
END
$test$;
ROLLBACK;
