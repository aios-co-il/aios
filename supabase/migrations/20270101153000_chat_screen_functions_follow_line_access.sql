-- The functions behind the Chat screen follow the access of each line: an owner of several lines
-- shares them one by one, so sharing one says nothing about the others.

-- Line owners (tenant_integrations.user_id) whose chats this user may read in this tenant on one
-- provider, or on all of them when none is given: themselves, and each owner whose lines there are
-- all org-wide or shared with the user; a super admin reads every line. Rows name the owner and the
-- provider but not always the line, so one line that isn't shared keeps its owner out.
-- Service role only.
DROP FUNCTION IF EXISTS public.chat_allowed_connection_user_ids(uuid, uuid);
CREATE OR REPLACE FUNCTION public.chat_allowed_connection_user_ids(
  p_tenant_id uuid,
  p_user_id uuid,
  p_provider public.chat_provider DEFAULT NULL
)
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(array_agg(owners.owner_id), ARRAY[]::uuid[])
  FROM (
    SELECT p_user_id AS owner_id
    UNION
    SELECT ti.user_id
    FROM public.tenant_integrations ti
    WHERE ti.tenant_id = p_tenant_id
      AND ti.user_id IS NOT NULL
      AND CASE
        WHEN p_provider IS NULL THEN ti.integration_type = ANY (enum_range(NULL::public.chat_provider)::text[])
        ELSE ti.integration_type = p_provider::text
      END
    GROUP BY ti.user_id
    HAVING bool_and(
      COALESCE(public.is_super_admin(p_user_id), false)
      OR ti.connection_visibility = 'org'
      OR EXISTS (
        SELECT 1
        FROM public.integration_user_permissions iup
        WHERE iup.integration_id = ti.id
          AND iup.user_id = p_user_id
      )
    )
  ) owners
  WHERE p_tenant_id IS NOT NULL
    AND p_user_id IS NOT NULL;
$$;

ALTER FUNCTION public.chat_allowed_connection_user_ids(uuid, uuid, public.chat_provider) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.chat_allowed_connection_user_ids(uuid, uuid, public.chat_provider) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_allowed_connection_user_ids(uuid, uuid, public.chat_provider) TO service_role;

COMMENT ON FUNCTION public.chat_allowed_connection_user_ids(uuid, uuid, public.chat_provider) IS
  'WhatsApp line owners whose chats a user may read in a tenant, per provider. Service role only; used by get_chat_contacts, user_can_link_whatsapp_chat and Carmen chat tools.';

-- The Chat screen's contact list. Same as before, except that it asks for the chosen provider's lines.
CREATE OR REPLACE FUNCTION public.get_chat_contacts(p_tenant_id uuid, p_connection_user_ids uuid[], p_provider chat_provider)
 RETURNS TABLE(contact_id uuid, contact_type text, name text, contact_name text, phone text, email text, agency_id uuid, agency_name text, unread_count bigint, last_message_at timestamp with time zone, is_blocked boolean, manychat_subscriber_id text, active_chat_provider chat_provider, whatsapp_avatar_url text, sender_phone text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  allowed_user_ids := public.chat_allowed_connection_user_ids(current_tenant_id, current_user_id, p_provider);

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
$function$;

-- Whether the signed-in user may link a WhatsApp chat to a team channel: they read a message of it
-- on a line of its provider.
CREATE OR REPLACE FUNCTION public.user_can_link_whatsapp_chat(p_channel_id uuid, p_tenant_id uuid, p_whatsapp_group_id uuid, p_whatsapp_chat_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL OR p_tenant_id IS NULL
     OR (p_whatsapp_group_id IS NULL AND COALESCE(p_whatsapp_chat_id, '') = '') THEN
    RETURN false;
  END IF;

  IF p_tenant_id IS DISTINCT FROM public.get_user_tenant_id(v_user)
     OR NOT EXISTS (
       SELECT 1 FROM public.team_channels c WHERE c.id = p_channel_id AND c.tenant_id = p_tenant_id
     ) THEN
    RETURN false;
  END IF;

  IF p_whatsapp_group_id IS NOT NULL AND NOT EXISTS (
    WITH lines AS MATERIALIZED (
      SELECT p.provider, public.chat_allowed_connection_user_ids(p_tenant_id, v_user, p.provider) AS owner_ids
      FROM unnest(enum_range(NULL::public.chat_provider)) AS p (provider)
    )
    SELECT 1
    FROM public.whatsapp_groups g
    JOIN public.chat_messages cm ON cm.group_id = g.id
    JOIN lines ON lines.provider = cm.provider AND cm.connection_user_id = ANY (lines.owner_ids)
    WHERE g.id = p_whatsapp_group_id
      AND g.tenant_id = p_tenant_id
      AND cm.tenant_id = p_tenant_id
  ) THEN
    RETURN false;
  END IF;

  IF COALESCE(p_whatsapp_chat_id, '') <> '' AND NOT EXISTS (
    WITH lines AS MATERIALIZED (
      SELECT p.provider, public.chat_allowed_connection_user_ids(p_tenant_id, v_user, p.provider) AS owner_ids
      FROM unnest(enum_range(NULL::public.chat_provider)) AS p (provider)
    )
    SELECT 1
    FROM public.chat_messages cm
    JOIN lines ON lines.provider = cm.provider AND cm.connection_user_id = ANY (lines.owner_ids)
    WHERE cm.tenant_id = p_tenant_id
      AND (
        (cm.group_id IS NULL AND cm.sender_phone = split_part(p_whatsapp_chat_id, '@', 1))
        OR cm.group_id IN (
          SELECT g.id
          FROM public.whatsapp_groups g
          WHERE g.tenant_id = p_tenant_id
            AND g.group_chat_id = p_whatsapp_chat_id
        )
      )
  ) THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$function$;

-- Marks every unread inbound message of an organization as read and returns how many. The
-- caller is a signed-in member of that organization, or a super admin.
CREATE OR REPLACE FUNCTION public.mark_all_chats_read(p_tenant_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF NOT COALESCE(
    public.user_is_tenant_member(p_tenant_id) OR public.is_super_admin(auth.uid()),
    false
  ) THEN
    RAISE EXCEPTION 'mark_all_chats_read: not a member of this organization'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.chat_messages
  SET read_at = now()
  WHERE tenant_id = p_tenant_id
    AND direction = 'inbound'
    AND read_at IS NULL;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_all_chats_read(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_chats_read(uuid) TO authenticated, service_role;
