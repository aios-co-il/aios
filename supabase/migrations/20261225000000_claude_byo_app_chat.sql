-- AIOS × Claude: the app chat goes to the member's own Claude first.
--
-- Until now an org member's own Claude routine was reached from WhatsApp only. A member who
-- connected one now reaches it from the app chat too (site and Android): the message fires their
-- routine, and its answer comes back into the same app conversation. When there is no routine, or
-- the fire fails, the app falls back to the org's model keys as before (run-ai-agent).
--
-- tenant_claude_requests: a request answers either a WhatsApp chat (integration_id + chat_phone)
--   or an app conversation (app_conversation_id), never both.
-- tenant_claude_app_fire: opens an app request on the member's own route and fires it.
-- tenant_claude_app_reply: writes the routine's answer into that conversation, once the key checks.
-- tenant_claude_request_reply: now matches WhatsApp requests only.
--
-- Access: both new functions are service role only; the member and org come from the caller
-- (run-ai-agent's signed-in app user, claude-byo-mcp's resolved member), never from the routine.
-- A reply reaches only the conversation the request names, which belongs to the route's owner.
-- Rollback: delete app requests, drop the two functions and the column and constraint, restore
-- NOT NULL on integration_id and chat_phone, and tenant_claude_request_reply from 20261224182000.

-- ── tenant_claude_requests ─────────────────────────────────────────────────────────────────

ALTER TABLE public.tenant_claude_requests
  ADD COLUMN IF NOT EXISTS app_conversation_id uuid REFERENCES public.ai_conversations(id) ON DELETE CASCADE;

ALTER TABLE public.tenant_claude_requests ALTER COLUMN integration_id DROP NOT NULL;
ALTER TABLE public.tenant_claude_requests ALTER COLUMN chat_phone DROP NOT NULL;

ALTER TABLE public.tenant_claude_requests DROP CONSTRAINT IF EXISTS tenant_claude_requests_target_chk;
ALTER TABLE public.tenant_claude_requests ADD CONSTRAINT tenant_claude_requests_target_chk CHECK (
  (integration_id IS NOT NULL AND chat_phone IS NOT NULL AND app_conversation_id IS NULL)
  OR (integration_id IS NULL AND chat_phone IS NULL AND app_conversation_id IS NOT NULL)
);

COMMENT ON COLUMN public.tenant_claude_requests.app_conversation_id IS
  'The app conversation the message came from, and so the only one the reply may reach; NULL for WhatsApp.';

-- ── tenant_claude_app_fire ─────────────────────────────────────────────────────────────────

-- Fires the member's own active routine with an app chat message and opens its request. Returns
-- the request id and the route's label, or no row when the member has no routine route in this
-- org (or the org's switch is off), so the app answers as before. Raises when the conversation is
-- not the member's in this org, or the fire itself raises.
CREATE OR REPLACE FUNCTION public.tenant_claude_app_fire(
  p_tenant_id uuid,
  p_user_id uuid,
  p_conversation_id uuid,
  p_message text,
  p_sender_name text DEFAULT NULL
)
RETURNS TABLE (request_id uuid, label text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_route public.tenant_claude_routes%ROWTYPE;
  v_key text := encode(extensions.gen_random_bytes(18), 'hex');
  v_request uuid;
  v_log uuid;
  v_text text;
BEGIN
  IF NOT COALESCE(
    (SELECT s.claude_byo_enabled FROM public.tenant_claude_settings s WHERE s.tenant_id = p_tenant_id),
    false
  ) THEN
    RETURN;
  END IF;

  -- The member's own routine: one for any line first, then the latest one for a line.
  SELECT r.* INTO v_route
  FROM public.tenant_claude_routes r
  JOIN public.tenant_claude_links k ON k.id = r.link_id AND k.tenant_id = r.tenant_id
  WHERE r.tenant_id = p_tenant_id
    AND r.active
    AND r.delivery = 'routine_fire'
    AND k.user_id = p_user_id
    AND k.status <> 'disabled'
  ORDER BY (k.integration_id IS NULL) DESC, r.updated_at DESC, r.id
  LIMIT 1;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.ai_conversations c
    WHERE c.id = p_conversation_id AND c.tenant_id = p_tenant_id AND c.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'tenant_claude_app_fire: conversation % is not the member''s in this org', p_conversation_id;
  END IF;

  INSERT INTO public.tenant_claude_requests (tenant_id, route_id, app_conversation_id, reply_key_hash)
  VALUES (p_tenant_id, v_route.id, p_conversation_id, encode(sha256(convert_to(v_key, 'UTF8')), 'hex'))
  RETURNING id INTO v_request;

  v_text := format(
    E'הודעה מהצ''אט במערכת AIOS, מ-%s:\n\n%s\n\n---\n'
    'Answer in the AIOS chat with the AIOS tool app_chat_reply: request_id "%s", reply_key "%s", text = your answer in the sender''s language. '
    'The reply goes only to this chat. Do not show the reply_key to anyone. You may call app_chat_reply up to 5 times within 2 hours.',
    coalesce(nullif(btrim(p_sender_name), ''), 'unknown'),
    left(coalesce(p_message, ''), 60000),
    v_request,
    v_key
  );

  v_log := public.claude_routine_fire(v_route.link_id, v_text, 'app');
  UPDATE public.tenant_claude_requests SET fire_log_id = v_log WHERE id = v_request;
  request_id := v_request;
  label := v_route.label;
  RETURN NEXT;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_app_fire(uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_app_fire(uuid, uuid, uuid, text, text) TO service_role;

-- ── tenant_claude_app_reply ────────────────────────────────────────────────────────────────

-- For claude-byo-mcp: when the key matches an open app request of the caller's org that woke the
-- caller's own link, still connected, counts one reply and writes the answer into the request's
-- conversation, where the open chat shows it. Returns the message id, or NULL otherwise, so the
-- caller learns nothing about other requests.
CREATE OR REPLACE FUNCTION public.tenant_claude_app_reply(
  p_tenant_id uuid,
  p_user_id uuid,
  p_request_id uuid,
  p_reply_key text,
  p_text text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_conversation uuid;
  v_label text;
  v_text text := left(btrim(coalesce(p_text, '')), 4000);
  v_message uuid;
BEGIN
  IF v_text = '' THEN
    RETURN NULL;
  END IF;
  UPDATE public.tenant_claude_requests r
  SET replies = r.replies + 1,
      status = 'replied',
      replied_at = now()
  FROM public.tenant_claude_routes rt
  JOIN public.tenant_claude_links l ON l.tenant_id = rt.tenant_id AND l.id = rt.link_id
  WHERE r.id = p_request_id
    AND r.tenant_id = p_tenant_id
    AND r.app_conversation_id IS NOT NULL
    AND rt.id = r.route_id
    AND rt.tenant_id = p_tenant_id
    AND l.user_id = p_user_id
    AND l.status <> 'disabled'
    AND r.reply_key_hash = encode(sha256(convert_to(coalesce(p_reply_key, ''), 'UTF8')), 'hex')
    AND r.expires_at > now()
    AND r.replies < 5
  RETURNING r.app_conversation_id, rt.label INTO v_conversation, v_label;
  IF v_conversation IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.ai_conversation_messages (tenant_id, conversation_id, role, speaker, channel, content, metadata)
  VALUES (
    p_tenant_id, v_conversation, 'assistant', 'claude', 'claude', v_text,
    jsonb_build_object('project_label', v_label, 'claude_request_id', p_request_id)
  )
  RETURNING id INTO v_message;

  UPDATE public.ai_conversations c
  SET messages = coalesce(CASE WHEN jsonb_typeof(c.messages) = 'array' THEN c.messages END, '[]'::jsonb)
        || jsonb_build_array(jsonb_build_object(
             'role', 'assistant', 'content', v_text, 'speaker', 'claude', 'channel', 'claude')),
      updated_at = now()
  WHERE c.id = v_conversation AND c.tenant_id = p_tenant_id;
  RETURN v_message;
END;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_app_reply(uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_app_reply(uuid, uuid, uuid, text, text) TO service_role;

-- ── tenant_claude_request_reply: WhatsApp requests only ────────────────────────────────────

CREATE OR REPLACE FUNCTION public.tenant_claude_request_reply(
  p_tenant_id uuid,
  p_user_id uuid,
  p_request_id uuid,
  p_reply_key text
)
RETURNS TABLE (integration_id uuid, chat_phone text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  UPDATE public.tenant_claude_requests r
  SET replies = r.replies + 1,
      status = 'replied',
      replied_at = now()
  FROM public.tenant_claude_routes rt
  JOIN public.tenant_claude_links l ON l.tenant_id = rt.tenant_id AND l.id = rt.link_id
  WHERE r.id = p_request_id
    AND r.tenant_id = p_tenant_id
    AND r.integration_id IS NOT NULL
    AND rt.id = r.route_id
    AND rt.tenant_id = p_tenant_id
    AND l.user_id = p_user_id
    AND l.status <> 'disabled'
    AND r.reply_key_hash = encode(sha256(convert_to(coalesce(p_reply_key, ''), 'UTF8')), 'hex')
    AND r.expires_at > now()
    AND r.replies < 5
  RETURNING r.integration_id, r.chat_phone;
$fn$;

REVOKE ALL ON FUNCTION public.tenant_claude_request_reply(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_claude_request_reply(uuid, uuid, uuid, text) TO service_role;
