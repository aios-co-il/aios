-- Claude asks David to approve a WhatsApp to a group, instead of sending it.
-- claude_queue_group_send_as_david() puts a send_message row in David's
-- approval queue (the AIOS bell), exactly like a direct-tool call that needs
-- approval. Nothing is sent here: once David approves, run-ai-agent's
-- send_message sends it from his line through claude_send_as, and the
-- client-send guard lets it reach a client's group as approved_send because
-- the row approved this very text for this very group.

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
DECLARE
  v_line public.claude_send_as_lines%ROWTYPE;
  v_group public.whatsapp_groups%ROWTYPE;
  v_agent uuid;
  v_text text := btrim(coalesce(p_message, ''));
  v_id uuid;
BEGIN
  IF v_text = '' OR length(v_text) > 4000 THEN
    RAISE EXCEPTION 'claude_queue_group_send_as_david: message must be 1-4000 characters';
  END IF;

  SELECT * INTO v_line FROM public.claude_send_as_lines WHERE sender_key = 'david';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claude_queue_group_send_as_david: no line for david';
  END IF;

  -- Only a group of David's own tenant, the tenant the send goes out in.
  SELECT * INTO v_group
  FROM public.whatsapp_groups
  WHERE group_chat_id = lower(btrim(coalesce(p_group_chat_id, '')))
    AND tenant_id = v_line.tenant_id
    AND NOT coalesce(is_blocked, false)
  ORDER BY created_at
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claude_queue_group_send_as_david: group % is not an open group of David''s organization', p_group_chat_id;
  END IF;

  SELECT id INTO v_agent
  FROM public.ai_agents
  WHERE tenant_id = v_line.tenant_id AND is_carmen
  ORDER BY created_at
  LIMIT 1;

  INSERT INTO public.agent_approval_queue (
    tenant_id, agent_id, requested_by, action_type, title, description,
    tool_name, tool_input, context, status, expires_at
  ) VALUES (
    v_line.tenant_id,
    v_agent,
    v_line.sender_user_id,
    'agent_direct_tool',
    'claude → send_message',
    'claude ביקש לשלוח לקבוצה ' || coalesce(v_group.group_name, v_group.group_chat_id) || ' — דורש אישור',
    'send_message',
    jsonb_build_object(
      'contact_type', 'group',
      'contact_id', v_group.id::text,
      'message_text', v_text
    ),
    jsonb_build_object(
      'caller', 'claude',
      'requested_via', left(coalesce(p_requested_by, ''), 200)
    ),
    'pending',
    now() + interval '24 hours'
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'approval_id', v_id,
    'group', v_group.group_name,
    'status', 'pending',
    'message', 'Queued in David''s approvals (AIOS bell). Nothing was sent; it goes out from his line once he approves.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claude_queue_group_send_as_david(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_queue_group_send_as_david(text, text, text) TO service_role;
