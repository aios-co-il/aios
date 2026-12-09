-- Green API echo lookup stops timing out (aios#1678).
--
-- merge_green_api_send_echo looks up the stored row of a Green API send by
-- (tenant, connection, idMessage) inside a BEFORE INSERT trigger. On
-- Production its ORDER BY created_at LIMIT 1 let the planner walk a wide index
-- instead of the idMessage one, the insert hit statement_timeout (57014),
-- which the function's EXCEPTION WHEN OTHERS does not catch, and the webhook
-- lost the message. The webhooks' own duplicate checks filter on the same
-- (tenant_id, raw_provider_data ->> 'idMessage') pair through PostgREST.
--
-- 1. A composite index on (tenant_id, idMessage) serves the trigger and those
--    PostgREST lookups. The build locks chat_messages writes while it runs
--    (0.3 s for 250k synthetic rows on a local database).
-- 2. The trigger filters in a subquery fenced with OFFSET 0 and sorts only the
--    rows it found, so the ORDER BY cannot steer the scan again.
-- Same behaviour otherwise: no rows change, nothing is resent.

CREATE INDEX IF NOT EXISTS idx_chat_messages_tenant_provider_msg_id
  ON public.chat_messages USING btree (tenant_id, (raw_provider_data ->> 'idMessage'))
  WHERE (raw_provider_data ->> 'idMessage') IS NOT NULL;

-- Merges a Green API send with its outgoingAPIMessageReceived echo (see
-- 20261030093000_client_card_system_send_log); only the lookup changed.
CREATE OR REPLACE FUNCTION public.merge_green_api_send_echo()
RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  SET lock_timeout TO '2s'
AS $$
DECLARE
  v_message_id text := nullif(btrim(NEW.raw_provider_data ->> 'idMessage'), '');
  v_existing public.chat_messages%ROWTYPE;
BEGIN
  IF v_message_id IS NULL
    OR coalesce(auth.jwt() ->> 'role', auth.role(), '') IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;
  BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(
      'chat_messages:green_api:' || NEW.tenant_id::text || ':'
        || coalesce(NEW.connection_user_id::text, '') || ':' || v_message_id,
      0
    ));
    -- OFFSET 0 keeps the filter on idx_chat_messages_tenant_provider_msg_id;
    -- the sort then sees only the few rows with this idMessage.
    SELECT found_row.* INTO v_existing
    FROM (
      SELECT m.*
      FROM public.chat_messages AS m
      WHERE m.tenant_id = NEW.tenant_id
        AND m.raw_provider_data ->> 'idMessage' = v_message_id
        AND m.connection_user_id IS NOT DISTINCT FROM NEW.connection_user_id
      OFFSET 0
    ) AS found_row
    ORDER BY found_row.created_at, found_row.id
    LIMIT 1;
    IF NOT FOUND THEN
      RETURN NEW;
    END IF;
    IF NEW.send_kind IN ('carmen', 'automation') AND v_existing.send_kind IS NULL THEN
      UPDATE public.chat_messages AS m
      SET
        send_kind = NEW.send_kind,
        send_ref = NEW.send_ref,
        client_id = CASE
            WHEN m.client_id IS NULL AND m.lead_id IS NULL AND m.group_id IS NULL
              THEN NEW.client_id
            ELSE m.client_id
          END,
        sent_by_user_id = coalesce(m.sent_by_user_id, NEW.sent_by_user_id),
        integration_id = coalesce(m.integration_id, NEW.integration_id),
        raw_provider_data = coalesce(m.raw_provider_data, '{}'::jsonb)
          || jsonb_build_object(NEW.send_kind, true)
      WHERE m.id = v_existing.id;
    END IF;
    RETURN NULL;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'merge_green_api_send_echo: message % stored without merging: % (%)',
      v_message_id, SQLERRM, SQLSTATE;
    RETURN NEW;
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.merge_green_api_send_echo()
  FROM PUBLIC, anon, authenticated;
