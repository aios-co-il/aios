-- aios#1671: a Claude project's answer to a question asked in a voice call reached the
-- conversation (carmen-project-reply appends it to ai_conversations.messages with channel
-- 'claude'), but the app's end-of-call save replaced the messages with the phone's transcript,
-- which never held it, so the answer was lost. The save now keeps those answers, and the app
-- reads new ones during the call to speak them.

-- Saves the transcript of the caller's voice call in p_tenant_id (a tenant they belong to):
-- a new titled conversation, or the messages of their own p_conversation_id, keeping the
-- project answers (channel 'claude') already there that the transcript does not hold.
CREATE OR REPLACE FUNCTION public.carmen_save_voice_conversation(
  p_tenant_id uuid,
  p_messages jsonb,
  p_title text DEFAULT NULL,
  p_conversation_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF jsonb_typeof(p_messages) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: messages must be a JSON array'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_messages) > 2000 OR octet_length(p_messages::text) > 2000000 THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: more than 2000 messages or 2 MB'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF char_length(p_title) > 200 THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: title longer than 200 characters'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_conversation_id IS NULL THEN
    INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
    VALUES (v_user, p_tenant_id, p_title, p_messages)
    RETURNING id INTO v_id;
    RETURN v_id;
  END IF;

  UPDATE public.ai_conversations c
  SET messages = p_messages || COALESCE((
    SELECT jsonb_agg(kept.message ORDER BY kept.position)
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(c.messages) = 'array' THEN c.messages ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS kept(message, position)
    WHERE kept.message->>'channel' = 'claude'
      AND NOT EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_messages) AS said(message)
        WHERE said.message->>'content' = kept.message->>'content'
      )
  ), '[]'::jsonb)
  WHERE c.id = p_conversation_id
    AND c.user_id = v_user
    AND c.tenant_id = p_tenant_id
  RETURNING c.id INTO v_id;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: conversation % not found', p_conversation_id
      USING ERRCODE = 'no_data_found';
  END IF;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_save_voice_conversation(uuid, jsonb, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_save_voice_conversation(uuid, jsonb, text, uuid)
  TO authenticated;

-- The Claude project answers (carmen-project-reply) written after p_after to the caller's own
-- conversation p_conversation_id in p_tenant_id, oldest first, at most 10: the app polls it
-- during a voice call. A member of another organization, or another user's conversation,
-- reads nothing.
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
    AND m.metadata ? 'project_request_id'
    AND m.created_at > p_after
  ORDER BY m.created_at
  LIMIT 10;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_project_replies(uuid, uuid, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_project_replies(uuid, uuid, timestamptz)
  TO authenticated;
