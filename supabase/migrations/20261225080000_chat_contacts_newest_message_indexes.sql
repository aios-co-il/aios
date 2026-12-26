-- The Chat page's contact list reads less per conversation (aios#2514).
--
-- get_chat_contacts read every message of every contact from the table to find
-- the newest one, and opened the provider payload of every unlinked message
-- for the avatar. The cost grew with the message history until the RPC took 4
-- to 5 seconds and passed the 8 second statement timeout.
--
-- It now takes each contact's newest message as the first entry of an index
-- ordered by contact and time, reads the payload of that one message only, and
-- counts unread messages from an index that holds only those. Listing the
-- unlinked numbers still walks their index entries, without the messages.
-- ORDER BY created_at DESC NULLS LAST matches these indexes and not
-- idx_chat_messages_created, so the planner cannot go back to walking the
-- whole table by time (aios#2231).
--
-- Signature, grants, owner, access checks and returned rows are unchanged
-- (supabase/tests/chat_contacts_newest_message.sql, chat_contacts_read_cost.sql),
-- except that an unlinked message without a date no longer counts as the newest.
-- idx_chat_messages_unlinked_thread stays: it leads with the line, for callers
-- with few of the organization's chats.
-- The index builds block writes to chat_messages while they run (0.7 s
-- together for 300k synthetic messages on a local database).

CREATE INDEX IF NOT EXISTS idx_chat_messages_client_newest
  ON public.chat_messages USING btree (client_id, created_at DESC NULLS LAST)
  INCLUDE (connection_user_id, provider)
  WHERE client_id IS NOT NULL AND is_blocked = false;

CREATE INDEX IF NOT EXISTS idx_chat_messages_lead_newest
  ON public.chat_messages USING btree (lead_id, created_at DESC NULLS LAST)
  INCLUDE (connection_user_id, provider)
  WHERE lead_id IS NOT NULL AND is_blocked = false;

CREATE INDEX IF NOT EXISTS idx_chat_messages_group_newest
  ON public.chat_messages USING btree (group_id, created_at DESC NULLS LAST)
  INCLUDE (connection_user_id, provider)
  WHERE group_id IS NOT NULL AND is_blocked = false;

CREATE INDEX IF NOT EXISTS idx_chat_messages_unlinked_newest
  ON public.chat_messages USING btree (tenant_id, sender_phone, created_at DESC NULLS LAST)
  INCLUDE (connection_user_id, provider)
  WHERE client_id IS NULL AND lead_id IS NULL AND group_id IS NULL AND is_blocked = false;

CREATE INDEX IF NOT EXISTS idx_chat_messages_unread_by_line
  ON public.chat_messages USING btree (connection_user_id, tenant_id)
  INCLUDE (client_id, lead_id, group_id, sender_phone, provider)
  WHERE direction = 'inbound' AND read_at IS NULL AND is_blocked = false;

-- Contacts and unlinked threads the caller may read in the tenant, newest first,
-- with unread counts, the newest message time and its provider.
CREATE OR REPLACE FUNCTION "public"."get_chat_contacts"("p_tenant_id" "uuid", "p_connection_user_ids" "uuid"[], "p_provider" "public"."chat_provider") RETURNS TABLE("contact_id" "uuid", "contact_type" "text", "name" "text", "contact_name" "text", "phone" "text", "email" "text", "agency_id" "uuid", "agency_name" "text", "unread_count" bigint, "last_message_at" timestamp with time zone, "is_blocked" boolean, "manychat_subscriber_id" "text", "active_chat_provider" "public"."chat_provider", "whatsapp_avatar_url" "text", "sender_phone" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  current_tenant_id uuid;
  current_user_id uuid;
  is_admin boolean;
  allowed_user_ids uuid[];
  user_ids uuid[];
BEGIN
  current_user_id := auth.uid();
  IF current_user_id IS NULL THEN
    RETURN;
  END IF;

  is_admin := COALESCE(public.is_super_admin(current_user_id), false);
  current_tenant_id := public.get_user_tenant_id(current_user_id);

  -- Only a super admin may ask for a tenant other than their own.
  IF p_tenant_id IS NOT NULL AND p_tenant_id IS DISTINCT FROM current_tenant_id THEN
    IF NOT is_admin THEN
      RETURN;
    END IF;
    current_tenant_id := p_tenant_id;
  END IF;

  IF current_tenant_id IS NULL THEN
    RETURN;
  END IF;

  -- Connection owners this caller may read: their own line, a line explicitly shared
  -- with them, and org-wide lines.
  allowed_user_ids := public.chat_allowed_connection_user_ids(current_tenant_id, current_user_id);

  user_ids := CASE
    WHEN p_connection_user_ids IS NULL THEN ARRAY[current_user_id]
    ELSE ARRAY(
      SELECT unnest(p_connection_user_ids)
      INTERSECT
      SELECT unnest(COALESCE(allowed_user_ids, ARRAY[current_user_id]))
    )
  END;

  IF array_length(user_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  -- Unread counts, each built once: MATERIALIZED keeps a join from counting again per contact.
  WITH client_unread AS MATERIALIZED (
    SELECT cm.client_id, COUNT(*) AS total
    FROM public.chat_messages cm
    WHERE cm.client_id IS NOT NULL
      AND cm.direction = 'inbound'
      AND cm.read_at IS NULL
      AND cm.is_blocked = false
      AND cm.connection_user_id = ANY(user_ids)
      AND (p_provider IS NULL OR cm.provider = p_provider)
    GROUP BY cm.client_id
  ), lead_unread AS MATERIALIZED (
    SELECT cm.lead_id, COUNT(*) AS total
    FROM public.chat_messages cm
    WHERE cm.lead_id IS NOT NULL
      AND cm.direction = 'inbound'
      AND cm.read_at IS NULL
      AND cm.is_blocked = false
      AND cm.connection_user_id = ANY(user_ids)
      AND (p_provider IS NULL OR cm.provider = p_provider)
    GROUP BY cm.lead_id
  ), group_unread AS MATERIALIZED (
    SELECT cm.group_id, COUNT(*) AS total
    FROM public.chat_messages cm
    WHERE cm.group_id IS NOT NULL
      AND cm.direction = 'inbound'
      AND cm.read_at IS NULL
      AND cm.is_blocked = false
      AND cm.connection_user_id = ANY(user_ids)
      AND (p_provider IS NULL OR cm.provider = p_provider)
    GROUP BY cm.group_id
  ), unlinked_unread AS MATERIALIZED (
    SELECT cm.sender_phone, COUNT(*) AS total
    FROM public.chat_messages cm
    WHERE cm.tenant_id = current_tenant_id
      AND cm.client_id IS NULL
      AND cm.lead_id IS NULL
      AND cm.group_id IS NULL
      AND cm.direction = 'inbound'
      AND cm.read_at IS NULL
      AND cm.is_blocked = false
      AND cm.connection_user_id = ANY(user_ids)
      AND (p_provider IS NULL OR cm.provider = p_provider)
    GROUP BY cm.sender_phone
  )
  SELECT * FROM (
    SELECT
      c.id AS contact_id,
      'client'::text AS contact_type,
      c.name AS name,
      c.contact_name AS contact_name,
      c.phone AS phone,
      c.email AS email,
      c.agency_id AS agency_id,
      a.name AS agency_name,
      COALESCE(unread.total, 0) AS unread_count,
      latest.created_at AS last_message_at,
      false AS is_blocked,
      c.manychat_subscriber_id AS manychat_subscriber_id,
      COALESCE(p_provider, latest.provider) AS active_chat_provider,
      c.whatsapp_avatar_url AS whatsapp_avatar_url,
      c.phone AS sender_phone
    FROM public.clients c
    JOIN public.agencies a ON c.agency_id = a.id
    -- The contact's newest message on these lines; no row means no thread.
    CROSS JOIN LATERAL (
      SELECT cm.created_at, cm.provider
      FROM public.chat_messages cm
      WHERE cm.client_id = c.id
        AND cm.connection_user_id = ANY(user_ids)
        AND (p_provider IS NULL OR cm.provider = p_provider)
        AND cm.is_blocked = false
      ORDER BY cm.created_at DESC NULLS LAST
      LIMIT 1
    ) latest
    LEFT JOIN client_unread unread ON unread.client_id = c.id
    WHERE c.tenant_id = current_tenant_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.blocked_contacts bc
        WHERE bc.client_id = c.id
          AND bc.connection_user_id = current_user_id
          AND bc.tenant_id = current_tenant_id
      )

    UNION ALL

    SELECT
      l.id AS contact_id,
      'lead'::text AS contact_type,
      l.company_name AS name,
      l.contact_name AS contact_name,
      l.phone AS phone,
      l.email AS email,
      l.agency_id AS agency_id,
      a.name AS agency_name,
      COALESCE(unread.total, 0) AS unread_count,
      latest.created_at AS last_message_at,
      false AS is_blocked,
      l.manychat_subscriber_id AS manychat_subscriber_id,
      COALESCE(p_provider, latest.provider) AS active_chat_provider,
      l.whatsapp_avatar_url AS whatsapp_avatar_url,
      l.phone AS sender_phone
    FROM public.leads l
    LEFT JOIN public.agencies a ON l.agency_id = a.id
    -- The contact's newest message on these lines; no row means no thread.
    CROSS JOIN LATERAL (
      SELECT cm.created_at, cm.provider
      FROM public.chat_messages cm
      WHERE cm.lead_id = l.id
        AND cm.connection_user_id = ANY(user_ids)
        AND (p_provider IS NULL OR cm.provider = p_provider)
        AND cm.is_blocked = false
      ORDER BY cm.created_at DESC NULLS LAST
      LIMIT 1
    ) latest
    LEFT JOIN lead_unread unread ON unread.lead_id = l.id
    WHERE l.tenant_id = current_tenant_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.blocked_contacts bc
        WHERE bc.lead_id = l.id
          AND bc.connection_user_id = current_user_id
          AND bc.tenant_id = current_tenant_id
      )

    UNION ALL

    SELECT
      g.id AS contact_id,
      'group'::text AS contact_type,
      g.group_name AS name,
      NULL::text AS contact_name,
      NULL::text AS phone,
      NULL::text AS email,
      g.agency_id AS agency_id,
      a.name AS agency_name,
      COALESCE(unread.total, 0) AS unread_count,
      latest.created_at AS last_message_at,
      false AS is_blocked,
      NULL::text AS manychat_subscriber_id,
      COALESCE(p_provider, latest.provider) AS active_chat_provider,
      g.whatsapp_avatar_url AS whatsapp_avatar_url,
      NULL::text AS sender_phone
    FROM public.whatsapp_groups g
    LEFT JOIN public.agencies a ON g.agency_id = a.id
    -- The contact's newest message on these lines; no row means no thread.
    CROSS JOIN LATERAL (
      SELECT cm.created_at, cm.provider
      FROM public.chat_messages cm
      WHERE cm.group_id = g.id
        AND cm.connection_user_id = ANY(user_ids)
        AND (p_provider IS NULL OR cm.provider = p_provider)
        AND cm.is_blocked = false
      ORDER BY cm.created_at DESC NULLS LAST
      LIMIT 1
    ) latest
    LEFT JOIN group_unread unread ON unread.group_id = g.id
    WHERE g.tenant_id = current_tenant_id
      AND g.is_blocked = false
      AND NOT EXISTS (
        SELECT 1
        FROM public.blocked_contacts bc
        WHERE bc.group_id = g.id
          AND bc.connection_user_id = current_user_id
          AND bc.tenant_id = current_tenant_id
      )

    UNION ALL

    -- Threads with a number that is not linked to a client, lead or group yet.
    SELECT
      md5(thread.sender_phone)::uuid AS contact_id,
      'unknown'::text AS contact_type,
      COALESCE(NULLIF(latest.sender_name, ''), thread.sender_phone, 'Unknown') AS name,
      NULL::text AS contact_name,
      thread.sender_phone AS phone,
      NULL::text AS email,
      NULL::uuid AS agency_id,
      NULL::text AS agency_name,
      COALESCE(unread.total, 0) AS unread_count,
      latest.created_at AS last_message_at,
      false AS is_blocked,
      NULL::text AS manychat_subscriber_id,
      COALESCE(p_provider, latest.provider) AS active_chat_provider,
      latest.raw_provider_data->>'senderProfileImage' AS whatsapp_avatar_url,
      thread.sender_phone AS sender_phone
    FROM (
      SELECT DISTINCT cm.sender_phone
      FROM public.chat_messages cm
      WHERE cm.tenant_id = current_tenant_id
        AND cm.client_id IS NULL
        AND cm.lead_id IS NULL
        AND cm.group_id IS NULL
        AND cm.sender_phone IS NOT NULL
        AND cm.connection_user_id = ANY(user_ids)
        AND (p_provider IS NULL OR cm.provider = p_provider)
        AND cm.is_blocked = false
    ) thread
    CROSS JOIN LATERAL (
      SELECT cm.created_at, cm.provider, cm.sender_name, cm.raw_provider_data
      FROM public.chat_messages cm
      WHERE cm.tenant_id = current_tenant_id
        AND cm.sender_phone = thread.sender_phone
        AND cm.client_id IS NULL
        AND cm.lead_id IS NULL
        AND cm.group_id IS NULL
        AND cm.connection_user_id = ANY(user_ids)
        AND (p_provider IS NULL OR cm.provider = p_provider)
        AND cm.is_blocked = false
      ORDER BY cm.created_at DESC NULLS LAST
      LIMIT 1
    ) latest
    LEFT JOIN unlinked_unread unread ON unread.sender_phone = thread.sender_phone
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.blocked_contacts bc
      WHERE bc.sender_phone = thread.sender_phone
        AND bc.connection_user_id = current_user_id
        AND bc.tenant_id = current_tenant_id
    )
  ) sub
  ORDER BY sub.last_message_at DESC NULLS LAST;
END;
$$;
