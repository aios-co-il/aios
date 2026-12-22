-- David, 13.12 16:10Z: a send to a client's group is approved in the agent's
-- chat and then goes out directly in his name (claude_send_as_david, logged as
-- owner_send), never through the approval queue. The queueing RPC from
-- 20261213150000 is kept only so old callers get a clear answer: it queues
-- nothing and points them at the direct path. Grants stay service-role only.

CREATE OR REPLACE FUNCTION public.claude_queue_group_send_as_david(
  p_group_chat_id text,
  p_message text,
  p_requested_by text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $$
BEGIN
  RAISE EXCEPTION USING
    ERRCODE = 'P0001',
    MESSAGE = 'claude_queue_group_send_as_david is retired: nothing was queued',
    HINT = 'Show David the draft in your chat; after his yes, send with claude_send_as_david(group_chat_id, message, files, requested_by).';
END;
$$;

REVOKE ALL ON FUNCTION public.claude_queue_group_send_as_david(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_queue_group_send_as_david(text, text, text) TO service_role;

COMMENT ON FUNCTION public.claude_queue_group_send_as_david(text, text, text) IS
  'Retired 14.12: raises and queues nothing. Group sends go out with claude_send_as_david after David approves the draft in the agent''s chat.';
