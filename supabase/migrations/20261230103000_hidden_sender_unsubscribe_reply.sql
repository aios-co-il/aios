-- A WhatsApp reply that asks to stop mailings can come from a sender whose
-- number WhatsApp hides: the message then carries only a hidden id, so
-- broadcast_opt_out_on_whatsapp_reply found no mailing sent to that "phone" and
-- dropped the request without a trace. The number is never guessed. The request
-- is kept in broadcast_opt_outs under the hidden id, with source
-- 'whatsapp_reply_hidden' and the sender's name in reason, and the blacklist
-- screen shows it as waiting for a person to block the real number.
--
-- Also accepts a few more short phrasings of the request, and a request from
-- someone whose send was tried (attempts > 0) but whose outcome was not saved:
-- the message may have reached them.

-- Is this message, as a whole, a request to stop mailings?
CREATE OR REPLACE FUNCTION public.broadcast_is_unsubscribe_reply(p_text text)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
AS $$
  SELECT x.t IN (
    'הסר', 'הסרה', 'להסרה', 'הסירו', 'תסיר', 'תסירו',
    'הסר אותי', 'הסירו אותי', 'תסיר אותי', 'תסירו אותי',
    'נא להסיר', 'נא להסיר אותי', 'אבקש להסיר', 'אבקש להסיר אותי',
    'להסיר', 'להסיר אותי', 'בבקשה להסיר', 'הסר בבקשה', 'הסר תודה',
    'הסר אותי מהרשימה', 'הסירו אותי מהרשימה', 'הסרה מהרשימה',
    'stop', 'unsubscribe', 'remove', 'remove me'
  )
  FROM (
    -- Lower-case, punctuation and emoji to spaces, collapsed and trimmed.
    SELECT btrim(regexp_replace(
      regexp_replace(lower(coalesce(p_text, '')), '[^a-z֐-׿]+', ' ', 'g'),
      '\s+', ' ', 'g'
    )) AS t
  ) x;
$$;

-- Did WhatsApp hide this sender's number, so that sender_phone is only their
-- hidden id (LID)? Our gateway names it in senderLid, Green API in the chat id.
CREATE OR REPLACE FUNCTION public.chat_message_sender_is_hidden(
  p_sender_phone text, p_raw jsonb
) RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    p_sender_phone <> '' AND (
      p_raw ->> 'senderLid' = p_sender_phone
      OR p_raw -> 'senderData' ->> 'chatId' = p_sender_phone || '@lid'
    ),
    false
  );
$$;

-- Keeps a hidden sender's unsubscribe request for a person to handle, when the
-- line it reached sent a WhatsApp mailing in the last 90 days.
CREATE OR REPLACE FUNCTION public.broadcast_note_hidden_unsubscribe(
  p_message public.chat_messages
) RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.broadcasts AS b
    JOIN public.broadcast_recipients AS r ON r.broadcast_id = b.id
    WHERE b.tenant_id = p_message.tenant_id
      AND b.channel = 'whatsapp'
      -- Either side may not name its line; the tenant's mailing then counts.
      AND (
        b.integration_id = p_message.integration_id
        OR b.integration_id IS NULL
        OR p_message.integration_id IS NULL
      )
      AND r.entity_type <> 'wa_group'
      AND r.sent_at >= now() - interval '90 days'
  ) THEN
    RAISE NOTICE 'broadcast_note_hidden_unsubscribe: message % reached a line with no recent mailing', p_message.id;
    RETURN;
  END IF;

  INSERT INTO public.broadcast_opt_outs (tenant_id, phone, channel, source, reason)
  VALUES (
    p_message.tenant_id, p_message.sender_phone, 'all',
    'whatsapp_reply_hidden', p_message.sender_name
  )
  ON CONFLICT (tenant_id, phone, channel) WHERE phone IS NOT NULL DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.broadcast_note_hidden_unsubscribe(public.chat_messages)
  FROM PUBLIC, anon, authenticated;

-- Blacklists the sender of an inbound private WhatsApp unsubscribe reply when
-- their phone received a mailing from the tenant; keeps a hidden sender's request.
CREATE OR REPLACE FUNCTION public.broadcast_opt_out_on_whatsapp_reply()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
DECLARE
  v_phone text;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RETURN NULL;
  END IF;
  IF NOT public.broadcast_is_unsubscribe_reply(NEW.message_text) THEN
    RETURN NULL;
  END IF;

  IF NEW.tenant_id IS NOT NULL AND public.chat_message_sender_is_hidden(
    NEW.sender_phone, NEW.raw_provider_data
  ) THEN
    PERFORM public.broadcast_note_hidden_unsubscribe(NEW);
    RETURN NULL;
  END IF;

  v_phone := public.broadcast_normalize_phone(NEW.sender_phone);
  IF v_phone IS NULL OR NEW.tenant_id IS NULL THEN
    RAISE NOTICE 'broadcast_opt_out_on_whatsapp_reply: message % has no tenant or phone', NEW.id;
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.broadcast_recipients AS r
    WHERE r.tenant_id = NEW.tenant_id
      AND r.phone = v_phone
      AND r.entity_type <> 'wa_group'
      AND (r.status IN ('sent', 'delivered', 'read') OR r.attempts > 0)
  ) THEN
    RAISE NOTICE 'broadcast_opt_out_on_whatsapp_reply: % never received a mailing from tenant %', v_phone, NEW.tenant_id;
    RETURN NULL;
  END IF;

  INSERT INTO public.broadcast_opt_outs (tenant_id, phone, channel, source)
  VALUES (NEW.tenant_id, v_phone, 'all', 'whatsapp_reply')
  ON CONFLICT (tenant_id, phone, channel) WHERE phone IS NOT NULL DO NOTHING;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Storing the inbound message matters more than the opt-out: log and go on.
  RAISE WARNING 'broadcast_opt_out_on_whatsapp_reply: message % not blacklisted: % (%)',
    NEW.id, SQLERRM, SQLSTATE;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.broadcast_opt_out_on_whatsapp_reply()
  FROM PUBLIC, anon, authenticated;
