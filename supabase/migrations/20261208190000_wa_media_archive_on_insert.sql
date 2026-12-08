-- Keeps a Green API message's file as it arrives (follow-up to 20261208140000_wa_media_links).
-- A provider's download address expires, so a wa_media_link opened days later could find
-- nothing to download. Each new Green API row that names a file now queues one service-role
-- POST to the wa-media-archive function, which downloads it once into the private wa-media bucket
-- (wa_message_media). A link opened later serves the kept copy.
--
-- Nothing is sent to anyone: the call only downloads and stores. A database without the Vault
-- secrets `project_url` and `service_role_key` (Staging, Preview branches, SQL tests) queues
-- nothing. Manus rows are not covered: their stored payloads carry `hasMedia` but no address.

-- Queues the wa-media-archive call for one new message.
CREATE OR REPLACE FUNCTION public.wa_media_archive_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project_url text;
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets WHERE name = 'project_url' LIMIT 1;
  SELECT decrypted_secret INTO v_key
  FROM vault.decrypted_secrets WHERE name = 'service_role_key' LIMIT 1;
  IF coalesce(v_project_url, '') = '' OR coalesce(v_key, '') = '' THEN
    RETURN NULL;
  END IF;

  PERFORM net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/wa-media-archive',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body := jsonb_build_object('tenant_id', NEW.tenant_id, 'message_id', NEW.id),
    timeout_milliseconds := 30000
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Storing the message matters more than keeping its file: log and go on.
  RAISE WARNING 'wa_media_archive_on_insert: message % not queued: % (%)',
    NEW.id, SQLERRM, SQLSTATE;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.wa_media_archive_on_insert()
  FROM PUBLIC, anon, authenticated;

-- Only Green API rows of a tenant that name a file enter the function.
DROP TRIGGER IF EXISTS chat_messages_wa_media_archive ON public.chat_messages;
CREATE TRIGGER chat_messages_wa_media_archive
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW
  WHEN (
    NEW.provider = 'green_api'
    AND NEW.tenant_id IS NOT NULL
    AND NEW.raw_provider_data #>> '{messageData,fileMessageData,downloadUrl}' IS NOT NULL
  )
  EXECUTE FUNCTION public.wa_media_archive_on_insert();
