-- The answers of a member's own Claude (tenant_claude_app_reply) never reached the phone app: in
-- a voice call they were not spoken, and the typed chat waited and then showed the hand-off line.
-- carmen_project_replies, which the app polls, returned only the answers of a Claude project
-- (metadata project_request_id), and an own Claude's answer carries claude_request_id. It now
-- returns both.
--
-- Access is unchanged: still the caller's own conversation, in an org they belong to, messages of
-- channel 'claude' only, authenticated only (CREATE OR REPLACE keeps the grants).
-- Rollback: carmen_project_replies from 20261208110000_carmen_voice_keeps_project_replies.

-- The answers of a Claude project or of the caller's own Claude written after p_after to the
-- caller's own conversation p_conversation_id in p_tenant_id, oldest first, at most 10: the app
-- polls it during a voice call and in the chat. A member of another organization, or another
-- user's conversation, reads nothing.
CREATE OR REPLACE FUNCTION public.carmen_project_replies(
  p_tenant_id uuid,
  p_conversation_id uuid,
  p_after timestamptz
)
RETURNS TABLE (id uuid, content text, project_label text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_project_replies: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN QUERY
  SELECT m.id, m.content, m.metadata->>'project_label', m.created_at
  FROM public.ai_conversation_messages m
  JOIN public.ai_conversations c
    ON c.id = m.conversation_id
   AND c.tenant_id = m.tenant_id
  WHERE m.tenant_id = p_tenant_id
    AND m.conversation_id = p_conversation_id
    AND c.user_id = auth.uid()
    AND m.channel = 'claude'
    AND m.metadata ?| ARRAY['project_request_id', 'claude_request_id']
    AND m.created_at > p_after
  ORDER BY m.created_at
  LIMIT 10;
END;
$$;
