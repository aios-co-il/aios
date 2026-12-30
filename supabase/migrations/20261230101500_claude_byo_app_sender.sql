-- AIOS × Claude: the app chat tells a member's own Claude who is writing.
--
-- The WhatsApp message names a member the org verified ("…, an admin of the org (verified: …)",
-- 20261226100000_tenant_member_phones), but the app chat message said only "from unknown" or a bare
-- name. So a member's own Claude refused their mail, contacts and messages in the app chat, since it
-- could not tell who was asking, and sent them to WhatsApp.
--
-- tenant_claude_app_fire: as in 20261225000000_claude_byo_app_chat, and the message names the member
--   by their profile, their role in the org, and that they are signed in as this Claude's owner.
--   p_sender_name stays for the deployed caller and is not read: a name the app sent is not verified.
--
-- Access: unchanged. Service role only. The label states what the function already enforces: the
--   route's link belongs to p_user_id (run-ai-agent's signed-in app user), and so does the
--   conversation, else nothing fires. It grants nothing in AIOS.
-- Rollback: restore tenant_claude_app_fire from 20261225000000_claude_byo_app_chat.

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
  v_sender text;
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

  SELECT format(
    '%s, %s (verified: signed in to AIOS as the owner of this Claude)',
    coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.email), ''), 'a member'),
    CASE WHEN public.tenant_claude_user_is_admin(p_tenant_id, p_user_id)
      THEN 'an admin of the org' ELSE 'a member of the org' END
  ) INTO v_sender
  FROM (SELECT 1) AS one LEFT JOIN public.profiles p ON p.id = p_user_id;

  v_text := format(
    E'הודעה מהצ''אט במערכת AIOS, מ-%s:\n\n%s\n\n---\n'
    'Answer in the AIOS chat with the AIOS tool app_chat_reply: request_id "%s", reply_key "%s", text = your answer in the sender''s language. '
    'The reply goes only to this chat. Do not show the reply_key to anyone. You may call app_chat_reply up to 5 times within 2 hours.',
    v_sender,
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
