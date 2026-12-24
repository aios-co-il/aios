-- Carmen stops drafting card updates from MarketingCaptain's WhatsApp groups:
-- the org's campaign manager writes those cards (client_group_events).
--
-- 1. get_client_group_digest_messages: an org that turned group updates off
--    keeps the groups of its clients to itself. Without this, an org that
--    shares such a client (DMM) would start drafting for it 40 hours after the
--    owner's last run. Everything else in the function is unchanged from
--    20261113110000, grants included.
-- 2. MarketingCaptain's card_stale_group kind is turned off, only while it was
--    never set. Pinned by id: on a database without the org (Staging, Preview)
--    this changes nothing. Fires carmen_manager_settings_guard, which resets
--    the kind's message ladders.
-- 3. Its live card drafts close as auto_cleared and their planned messages are
--    cancelled: the collector that would close them no longer runs.

CREATE OR REPLACE FUNCTION public.get_client_group_digest_messages(
  p_tenant_id uuid,
  p_connection_user_ids uuid[],
  p_since timestamptz,
  p_collector text,
  p_provider public.chat_provider DEFAULT 'green_api',
  p_client_ids uuid[] DEFAULT NULL,
  p_per_group integer DEFAULT 60
)
RETURNS TABLE (
  client_id uuid,
  client_name text,
  client_tenant_id uuid,
  group_id uuid,
  group_chat_id text,
  group_name text,
  messages jsonb
)
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
AS $$
  WITH related_tenants AS (
    SELECT p_tenant_id AS tenant_id
    UNION
    SELECT ata.source_tenant_id
    FROM public.agency_tenant_access AS ata
    WHERE ata.accessing_tenant_id = p_tenant_id
    UNION
    SELECT ata.accessing_tenant_id
    FROM public.agency_tenant_access AS ata
    WHERE ata.source_tenant_id = p_tenant_id
  ),
  links AS (
    SELECT c.id AS client_id, g.group_chat_id
    FROM public.clients AS c
    JOIN public.whatsapp_groups AS g ON g.id = c.whatsapp_group_id
    WHERE c.tenant_id IN (SELECT rt.tenant_id FROM related_tenants AS rt)
    UNION
    SELECT l.client_id, g.group_chat_id
    FROM public.team_channel_whatsapp_links AS l
    JOIN public.whatsapp_groups AS g ON g.id = l.whatsapp_group_id
    WHERE l.client_id IS NOT NULL
      AND l.tenant_id IN (SELECT rt.tenant_id FROM related_tenants AS rt)
    UNION
    SELECT a.client_id, g.group_chat_id
    FROM public.carmen_client_group_access AS a
    JOIN public.whatsapp_groups AS g ON g.id = a.whatsapp_group_id
    WHERE a.tenant_id IN (SELECT rt.tenant_id FROM related_tenants AS rt)
  ),
  -- Links to an active client whose card the tenant may write.
  scoped_links AS (
    SELECT lk.group_chat_id, c.id AS client_id
    FROM links AS lk
    JOIN public.clients AS c ON c.id = lk.client_id
    WHERE c.status IN ('active', 'onboarding')
      AND (c.tenant_id = p_tenant_id OR EXISTS (
        SELECT 1
        FROM public.agency_tenant_access AS ata
        WHERE ata.accessing_tenant_id = p_tenant_id
          AND ata.source_tenant_id = c.tenant_id
          AND ata.agency_id = c.agency_id
          AND ata.access_level = 'read_write'))
  ),
  -- The tenant's own group rows linked to exactly one such client.
  owned AS (
    SELECT g.id AS group_id,
           g.group_chat_id,
           g.group_name,
           (array_agg(DISTINCT sl.client_id))[1] AS client_id
    FROM public.whatsapp_groups AS g
    JOIN scoped_links AS sl ON sl.group_chat_id = g.group_chat_id
    WHERE g.tenant_id = p_tenant_id
      AND NOT g.is_blocked
    GROUP BY g.id, g.group_chat_id, g.group_name
    HAVING count(DISTINCT sl.client_id) = 1
  ),
  -- ...minus the groups of another tenant's client that tenant reads itself,
  -- or whose group updates it turned off (its team writes those cards).
  scoped AS (
    SELECT o.group_id, o.group_chat_id, o.group_name, c.id AS client_id,
           c.name AS client_name, c.tenant_id AS client_tenant_id
    FROM owned AS o
    JOIN public.clients AS c ON c.id = o.client_id
    WHERE (p_client_ids IS NULL OR o.client_id = ANY (p_client_ids))
      AND (c.tenant_id = p_tenant_id OR NOT EXISTS (
        SELECT 1
        FROM public.tenant_heartbeat_settings AS hs
        WHERE hs.tenant_id = c.tenant_id
          AND hs.pulse_alert_rules
            #>> '{manager,kinds,card_stale_group,enabled}' = 'false'))
      AND (c.tenant_id = p_tenant_id OR NOT EXISTS (
        SELECT 1
        FROM public.carmen_round_state AS rs
        JOIN public.whatsapp_groups AS own
          ON own.tenant_id = rs.tenant_id AND own.group_chat_id = o.group_chat_id
        JOIN public.chat_messages AS ocm ON ocm.group_id = own.id
        WHERE rs.tenant_id = c.tenant_id
          AND rs.collector = p_collector
          AND rs.last_run_at >= now() - interval '40 hours'
          AND jsonb_typeof(rs.watermark -> 'read_lines') = 'array'
          AND (rs.watermark -> 'read_lines') ? ocm.connection_user_id::text
          AND ocm.tenant_id = own.tenant_id
          AND ocm.provider = p_provider
          AND ocm.created_at > greatest(p_since, now() - interval '7 days')))
  ),
  windowed AS (
    SELECT m.id, m.group_id, m.created_at, m.direction, m.sender_phone,
           m.sent_by_user_id, m.send_kind, m.message_text,
           m.connection_user_id,
           m.direction = 'outbound' AND m.provider = 'green_api'
             AND (m.raw_provider_data ->> 'typeWebhook' = 'outgoingMessageReceived'
               OR (m.raw_provider_data ->> 'typeWebhook' = 'outgoingMessageStatus'
                 AND coalesce(m.raw_provider_data ->> 'sendByApi', 'false') <> 'true'))
             AS typed_on_phone,
           coalesce(m.raw_provider_data ->> 'idMessage', m.id::text) AS provider_id,
           coalesce(m.raw_provider_data -> 'senderData' ->> 'sender',
                    m.raw_provider_data ->> '_group_author_raw') AS author_raw
    FROM public.chat_messages AS m
    JOIN scoped AS s ON s.group_id = m.group_id
    WHERE m.tenant_id = p_tenant_id
      AND m.provider = p_provider
      AND m.connection_user_id = ANY (p_connection_user_ids)
      AND m.created_at > greatest(p_since, now() - interval '7 days')
      AND NOT m.is_blocked
      AND NOT EXISTS (
        SELECT 1
        FROM public.blocked_contacts AS bc
        WHERE bc.tenant_id = p_tenant_id
          AND bc.connection_user_id = m.connection_user_id
          AND bc.group_id = m.group_id)
  ),
  -- The sender is still a LID when its stored digits are the @lid author's.
  senders AS (
    SELECT w.*,
           coalesce(w.author_raw LIKE '%@lid%'
             AND regexp_replace(coalesce(w.sender_phone, ''), '\D', '', 'g')
               = regexp_replace(split_part(w.author_raw, '@', 1), '\D', '', 'g'),
             false) AS from_lid
    FROM windowed AS w
  ),
  keyed AS (
    SELECT s.*,
           CASE WHEN s.from_lid THEN public.phone_match_key(lm.phone)
                ELSE public.phone_match_key(s.sender_phone) END AS match_key,
           s.from_lid AND lm.phone IS NULL AS lid_unmapped
    FROM senders AS s
    LEFT JOIN public.wa_lid_map AS lm
      ON s.from_lid
     AND lm.lid = regexp_replace(s.sender_phone, '\D', '', 'g')
  ),
  deduped AS (
    SELECT DISTINCT ON (k.group_id, k.provider_id) k.*
    FROM keyed AS k
    ORDER BY k.group_id, k.provider_id, (k.direction = 'outbound') DESC,
             k.created_at, k.id
  ),
  recent AS (
    SELECT d.*,
           row_number() OVER (
             PARTITION BY d.group_id ORDER BY d.created_at DESC, d.id DESC
           ) AS age
    FROM deduped AS d
  )
  SELECT s.client_id,
         s.client_name,
         s.client_tenant_id,
         s.group_id,
         s.group_chat_id,
         s.group_name,
         jsonb_agg(
           jsonb_build_object(
             'id', r.id,
             'provider_id', r.provider_id,
             'at', r.created_at,
             'out', r.direction = 'outbound' OR r.sent_by_user_id IS NOT NULL,
             'sent_by', r.sent_by_user_id,
             'send_kind', r.send_kind,
             'typed_on_phone', coalesce(r.typed_on_phone, false),
             'line_user', r.connection_user_id,
             'key', r.match_key,
             'lid_unmapped', r.lid_unmapped,
             'text', left(r.message_text, 500)
           )
           ORDER BY r.created_at, r.id
         ) AS messages
  FROM recent AS r
  JOIN scoped AS s ON s.group_id = r.group_id
  WHERE r.age <= least(greatest(coalesce(p_per_group, 60), 1), 200)
  GROUP BY s.client_id, s.client_name, s.client_tenant_id, s.group_id,
           s.group_chat_id, s.group_name
$$;

DO $group_updates_off$
DECLARE
  c_marketing_captain constant uuid := '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019';
  v_rows integer;
BEGIN
  UPDATE public.tenant_heartbeat_settings AS s
  SET pulse_alert_rules = s.pulse_alert_rules
    || jsonb_build_object('manager', s.pulse_alert_rules -> 'manager'
      || jsonb_build_object('kinds',
        coalesce(s.pulse_alert_rules #> '{manager,kinds}', '{}'::jsonb)
        || jsonb_build_object('card_stale_group',
          coalesce(s.pulse_alert_rules #> '{manager,kinds,card_stale_group}', '{}'::jsonb)
          || '{"enabled": false}'::jsonb)))
  WHERE s.tenant_id = c_marketing_captain
    AND jsonb_typeof(s.pulse_alert_rules -> 'manager') = 'object'
    AND s.pulse_alert_rules #> '{manager,kinds,card_stale_group,enabled}' IS NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RAISE NOTICE 'group updates turned off for % tenant(s)', v_rows;

  IF v_rows > 0 THEN
    SELECT count(*) INTO v_rows
    FROM public.carmen_finding_mark_missing(
      c_marketing_captain, 'card_stale_group', '{}'::text[], NULL, NULL, 1, NULL);
    RAISE NOTICE 'closed % card draft(s)', v_rows;
  END IF;
END
$group_updates_off$;
