-- Client card: log the messages sent in the owner's name (owner_send,
-- approved_send) like Carmen's, one entry per message with up to 300
-- characters of its text.
--
-- Since 14.12 the weekly and campaign updates to client groups go out through
-- claude-send-as (send_kind owner_send) or an approved agent send
-- (approved_send). log_system_send_on_client_card logged only chat,
-- broadcast, carmen and automation, so these updates never reached the client
-- card (found on בינת הופמן: nothing after 13.12). The same rules apply as for
-- carmen: server writes only, the tenant's card_log_system_sends switch, a
-- client resolved from the row or from a group linked to exactly one client,
-- and tenant_can_write_client.
--
-- Backfill: the owner_send / approved_send rows already stored get their
-- entry once (record_client_card_entry dedupes on source_ref), dated at the
-- send. Nothing is sent. Safe to re-run.

CREATE OR REPLACE FUNCTION public.log_system_send_on_client_card()
RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  SET lock_timeout TO '2s'
AS $$
DECLARE
  v_kind text := NEW.send_kind;
  v_role text;
  v_sender uuid;
  v_client uuid := NEW.client_id;
  v_client_tenant uuid;
  v_sent_at timestamptz := coalesce(NEW.created_at, now());
  v_day date;
  v_where text := '';
  v_group_name text;
  v_actor uuid;
  v_ref text;
  v_content text;
  v_text text;
  v_name text;
  v_entry_id uuid;
  v_inserted boolean;
  v_meta jsonb;
  v_count integer;
  v_last timestamptz;
BEGIN
  BEGIN
    IF NEW.direction IS DISTINCT FROM 'outbound'
      OR v_kind IS NULL
      OR v_kind NOT IN ('chat', 'broadcast', 'carmen', 'automation', 'owner_send', 'approved_send') THEN
      RETURN NULL;
    END IF;
    -- Who wrote the row. A signed-in person's token (the browser, or a sender
    -- acting for that person) may log only chat, as that person; broadcast,
    -- carmen and automation entries come only from the server.
    v_role := coalesce(auth.jwt() ->> 'role', auth.role(), '');
    IF v_role IN ('authenticated', 'anon') THEN
      IF v_kind <> 'chat' THEN
        RETURN NULL;
      END IF;
      v_sender := auth.uid();
    ELSE
      v_sender := NEW.sent_by_user_id;
    END IF;
    IF v_sender IS NULL AND v_kind NOT IN ('carmen', 'automation') THEN
      RETURN NULL;
    END IF;
    IF NOT public.client_card_logs_system_sends(NEW.tenant_id) THEN
      RETURN NULL;
    END IF;

    IF v_client IS NULL AND NEW.group_id IS NOT NULL THEN
      v_client := public.resolve_whatsapp_group_client(NEW.group_id);
    END IF;
    IF v_client IS NULL THEN
      RETURN NULL;
    END IF;

    -- The sending tenant must be allowed to write this client's card, the
    -- rule record_client_card_entry also checks: here too, because a later
    -- chat send only updates today's entry.
    IF NOT public.tenant_can_write_client(NEW.tenant_id, v_client) THEN
      RAISE NOTICE 'log_system_send_on_client_card: tenant % may not write client %, message % not logged',
        NEW.tenant_id, v_client, NEW.id;
      RETURN NULL;
    END IF;
    SELECT c.tenant_id INTO v_client_tenant
    FROM public.clients AS c
    WHERE c.id = v_client;

    IF NEW.group_id IS NOT NULL THEN
      -- Only a group of the sending tenant or the client's tenant is named.
      SELECT nullif(btrim(g.group_name), '') INTO v_group_name
      FROM public.whatsapp_groups AS g
      WHERE g.id = NEW.group_id
        AND g.tenant_id IN (NEW.tenant_id, v_client_tenant);
      v_where := CASE
        WHEN v_group_name IS NOT NULL THEN ' בקבוצה "' || v_group_name || '"'
        ELSE ' בקבוצת הלקוח'
      END;
    END IF;

    v_actor := public.client_card_profile_or_null(v_sender);

    IF v_kind = 'broadcast' THEN
      IF NEW.send_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        SELECT nullif(btrim(b.name), '') INTO v_name
        FROM public.broadcasts AS b
        WHERE b.id = NEW.send_ref::uuid
          AND b.tenant_id = NEW.tenant_id;
      END IF;
      v_ref := CASE
        WHEN NEW.send_ref IS NOT NULL THEN 'broadcast:' || NEW.send_ref || ':' || v_client::text
        ELSE 'broadcast:message:' || NEW.id::text
      END;
      v_content := CASE
        WHEN v_name IS NOT NULL THEN 'הדיוור "' || v_name || '" נשלח ללקוח בוואטסאפ'
        ELSE 'דיוור נשלח ללקוח בוואטסאפ'
      END || v_where;
      PERFORM public.record_client_card_entry(
        p_tenant => NEW.tenant_id,
        p_client => v_client,
        p_content => v_content,
        p_update_type => 'broadcast_sent',
        p_source => 'system_send',
        p_source_ref => v_ref,
        p_attributed_user => v_actor,
        p_counts_as_contact => NULL,
        p_metadata => jsonb_strip_nulls(jsonb_build_object(
          'send_kind', v_kind,
          'broadcast_id', NEW.send_ref,
          'chat_message_id', NEW.id,
          'group_id', NEW.group_id
        ))
      );
      RETURN NULL;
    END IF;

    IF v_kind IN ('carmen', 'automation', 'owner_send', 'approved_send') THEN
      v_text := btrim(coalesce(NEW.message_text, ''));
      IF char_length(v_text) > 300 THEN
        v_text := left(v_text, 300) || '…';
      END IF;
      v_content := CASE v_kind
          WHEN 'carmen' THEN 'כרמן שלחה ללקוח הודעת וואטסאפ'
          WHEN 'automation' THEN 'אוטומציה שלחה ללקוח הודעת וואטסאפ'
          -- owner_send / approved_send: a message sent in the owner's name
          -- (claude-send-as, or a send the owner approved in the agent chat).
          ELSE 'נשלח ללקוח עדכון בוואטסאפ'
        END
        || v_where
        || CASE WHEN v_text <> '' THEN E':\n' || v_text ELSE '' END;
      PERFORM public.record_client_card_entry(
        p_tenant => NEW.tenant_id,
        p_client => v_client,
        p_content => v_content,
        p_update_type => CASE v_kind
          WHEN 'carmen' THEN 'carmen_message'
          WHEN 'automation' THEN 'automation_message'
          ELSE 'whatsapp_sent'
        END,
        p_source => 'system_send',
        p_source_ref => v_kind || ':' || NEW.id::text,
        p_attributed_user => v_actor,
        p_counts_as_contact => NULL,
        p_metadata => jsonb_strip_nulls(jsonb_build_object(
          'send_kind', v_kind,
          'send_ref', NEW.send_ref,
          'chat_message_id', NEW.id,
          'group_id', NEW.group_id
        ))
      );
      RETURN NULL;
    END IF;

    -- chat: one entry per sending tenant per client thread per Israel day,
    -- no message text. The entry lives in the sending tenant, like every
    -- other entry, so the client's org and an agency org that shares it each
    -- count their own sends; the shared card shows both entries.
    v_day := (v_sent_at AT TIME ZONE 'Asia/Jerusalem')::date;
    v_ref := 'chat:' || NEW.tenant_id::text || ':' || v_client::text || ':'
      || coalesce(NEW.group_id::text, 'dm') || ':'
      || to_char(v_day, 'YYYY-MM-DD');

    -- Not an upsert: record_client_card_entry is the only writer (validation
    -- and attribution), so the count update follows it.
    SELECT u.id, coalesce(u.metadata, '{}'::jsonb)
    INTO v_entry_id, v_meta
    FROM public.client_updates AS u
    WHERE u.client_id = v_client
      AND u.tenant_id = NEW.tenant_id
      AND u.source = 'system_send'
      AND u.source_ref = v_ref
    FOR UPDATE;

    IF v_entry_id IS NULL THEN
      SELECT r.entry_id, r.inserted
      INTO v_entry_id, v_inserted
      FROM public.record_client_card_entry(
        p_tenant => NEW.tenant_id,
        p_client => v_client,
        p_content => 'נשלחה ללקוח הודעת וואטסאפ אחת'
          || coalesce(nullif(v_where, ''), ' בצ׳אט הפרטי')
          || ' ב-' || to_char(v_day, 'DD.MM.YYYY')
          || ', בשעה ' || to_char(v_sent_at AT TIME ZONE 'Asia/Jerusalem', 'HH24:MI'),
        p_update_type => 'whatsapp_sent',
        p_source => 'system_send',
        p_source_ref => v_ref,
        p_attributed_user => v_actor,
        p_counts_as_contact => NULL,
        p_metadata => jsonb_strip_nulls(jsonb_build_object(
          'send_kind', v_kind,
          'thread', coalesce(NEW.group_id::text, 'dm'),
          'group_id', NEW.group_id,
          'israel_date', to_char(v_day, 'YYYY-MM-DD'),
          'count', 1,
          'first_sent_at', v_sent_at,
          'last_sent_at', v_sent_at,
          'last_message_id', NEW.id
        ))
      ) AS r;
      IF v_inserted THEN
        RETURN NULL;
      END IF;
      -- Another send won the race for today's entry: count this one on it.
      SELECT u.id, coalesce(u.metadata, '{}'::jsonb)
      INTO v_entry_id, v_meta
      FROM public.client_updates AS u
      WHERE u.client_id = v_client
        AND u.tenant_id = NEW.tenant_id
        AND u.source = 'system_send'
        AND u.source_ref = v_ref
      FOR UPDATE;
      IF v_entry_id IS NULL THEN
        RETURN NULL;
      END IF;
    END IF;

    v_count := CASE
        WHEN (v_meta ->> 'count') ~ '^[0-9]{1,9}$' THEN (v_meta ->> 'count')::integer
        ELSE 1
      END + 1;
    v_last := greatest(coalesce((v_meta ->> 'last_sent_at')::timestamptz, v_sent_at), v_sent_at);
    UPDATE public.client_updates AS u
    SET
      content = 'נשלחו ללקוח ' || v_count::text || ' הודעות וואטסאפ'
        || coalesce(nullif(v_where, ''), ' בצ׳אט הפרטי')
        || ' ב-' || to_char(v_day, 'DD.MM.YYYY')
        || ', האחרונה בשעה ' || to_char(v_last AT TIME ZONE 'Asia/Jerusalem', 'HH24:MI'),
      metadata = v_meta || jsonb_build_object(
        'count', v_count,
        'last_sent_at', v_last,
        'last_message_id', NEW.id
      ),
      updated_at = now()
    WHERE u.id = v_entry_id;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'log_system_send_on_client_card: message % not logged: % (%)',
      NEW.id, SQLERRM, SQLSTATE;
  END;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.log_system_send_on_client_card()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS chat_messages_log_system_send ON public.chat_messages;
CREATE TRIGGER chat_messages_log_system_send
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW
  WHEN (
    NEW.direction = 'outbound'
    AND NEW.send_kind IN ('chat', 'broadcast', 'carmen', 'automation', 'owner_send', 'approved_send')
  )
  EXECUTE FUNCTION public.log_system_send_on_client_card();

-- Backfill: the insert trigger cannot fire for rows already stored, so each
-- stored owner_send / approved_send row gets the entry the function above
-- would have written, with the same checks.
DO $backfill$
DECLARE
  r record;
  v_client uuid;
  v_where text;
  v_group_name text;
  v_text text;
  v_ref text;
  v_entry uuid;
BEGIN
  FOR r IN
    SELECT m.*
    FROM public.chat_messages AS m
    WHERE m.direction = 'outbound'
      AND m.send_kind IN ('owner_send', 'approved_send')
      AND m.sent_by_user_id IS NOT NULL
    ORDER BY m.created_at
  LOOP
    BEGIN
      IF NOT public.client_card_logs_system_sends(r.tenant_id) THEN
        CONTINUE;
      END IF;
      v_client := r.client_id;
      IF v_client IS NULL AND r.group_id IS NOT NULL THEN
        v_client := public.resolve_whatsapp_group_client(r.group_id);
      END IF;
      IF v_client IS NULL OR NOT public.tenant_can_write_client(r.tenant_id, v_client) THEN
        CONTINUE;
      END IF;
      v_ref := r.send_kind || ':' || r.id::text;
      IF EXISTS (
        SELECT 1 FROM public.client_updates AS u
        WHERE u.client_id = v_client AND u.tenant_id = r.tenant_id
          AND u.source = 'system_send' AND u.source_ref = v_ref
      ) THEN
        CONTINUE;
      END IF;
      v_where := '';
      IF r.group_id IS NOT NULL THEN
        SELECT nullif(btrim(g.group_name), '') INTO v_group_name
        FROM public.whatsapp_groups AS g
        JOIN public.clients AS c ON c.id = v_client
        WHERE g.id = r.group_id AND g.tenant_id IN (r.tenant_id, c.tenant_id);
        v_where := CASE
          WHEN v_group_name IS NOT NULL THEN ' בקבוצה "' || v_group_name || '"'
          ELSE ' בקבוצת הלקוח'
        END;
      END IF;
      v_text := btrim(coalesce(r.message_text, ''));
      IF char_length(v_text) > 300 THEN
        v_text := left(v_text, 300) || '…';
      END IF;
      SELECT x.entry_id INTO v_entry
      FROM public.record_client_card_entry(
        p_tenant => r.tenant_id,
        p_client => v_client,
        p_content => 'נשלח ללקוח עדכון בוואטסאפ' || v_where
          || CASE WHEN v_text <> '' THEN E':\n' || v_text ELSE '' END,
        p_update_type => 'whatsapp_sent',
        p_source => 'system_send',
        p_source_ref => v_ref,
        p_attributed_user => public.client_card_profile_or_null(r.sent_by_user_id),
        p_counts_as_contact => NULL,
        p_metadata => jsonb_strip_nulls(jsonb_build_object(
          'send_kind', r.send_kind,
          'send_ref', r.send_ref,
          'chat_message_id', r.id,
          'group_id', r.group_id,
          'backfilled', true
        ))
      ) AS x;
      -- Dated at the send, so the card shows it in its place.
      UPDATE public.client_updates SET created_at = r.created_at
      WHERE id = v_entry AND created_at > r.created_at;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'owner send backfill: message % not logged: % (%)', r.id, SQLERRM, SQLSTATE;
    END;
  END LOOP;
END
$backfill$;
