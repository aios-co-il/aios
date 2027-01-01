-- The rows that belong to a conversation follow the access of the conversation itself:
-- ai_conversation_messages and agent_channel_sessions are read by the conversation's owner in
-- the organization they work in, and by a super admin, as ai_conversations already is. No
-- conversation is shared with other members, so there is no third reader.
--
-- Only edge functions (service role) and SECURITY DEFINER functions write these rows, so the
-- write policies and the client roles' write grants go.
--
-- Unchanged: ai_conversations, the service role, carmen_project_replies and realtime for the
-- owner's open chat. No row is changed.
-- Rollback: the policies and grants of these two tables in 20261009000000_production_baseline.

DROP POLICY IF EXISTS "Tenant members can view conversation messages" ON public.ai_conversation_messages;
DROP POLICY IF EXISTS "Tenant members can insert conversation messages" ON public.ai_conversation_messages;

-- Read by the conversation's owner, in their active organization, and by a super admin. Each
-- lookup sits in a subquery so it runs once per query, not once per message.
CREATE POLICY "Conversation owners can view their messages"
  ON public.ai_conversation_messages
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
      AND conversation_id IN (
        SELECT c.id
        FROM public.ai_conversations c
        WHERE c.user_id = (SELECT auth.uid())
          AND c.tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
      )
    )
  );

DROP POLICY IF EXISTS "Tenant members can view channel sessions" ON public.agent_channel_sessions;
DROP POLICY IF EXISTS "Tenant members can insert channel sessions" ON public.agent_channel_sessions;
DROP POLICY IF EXISTS "Tenant members can update channel sessions" ON public.agent_channel_sessions;

-- Read by the same people as the messages of the session's conversation.
CREATE POLICY "Conversation owners can view their channel sessions"
  ON public.agent_channel_sessions
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
      AND conversation_id IN (
        SELECT c.id
        FROM public.ai_conversations c
        WHERE c.user_id = (SELECT auth.uid())
          AND c.tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
      )
    )
  );

REVOKE ALL ON public.ai_conversation_messages, public.agent_channel_sessions FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE ON public.ai_conversation_messages, public.agent_channel_sessions
  FROM authenticated;
