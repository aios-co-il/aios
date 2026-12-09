-- wa_media_archive_on_insert (20261208190000): a new Green API row naming a file queues one
-- service-role POST to wa-media-archive with its tenant and message; other rows, and a database
-- without the Vault secrets, queue nothing. Synthetic rows; rolls back.
BEGIN;
CREATE TEMP TABLE wa_media_archive_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid;
  message uuid;
  queued_before bigint;
  request record;
  file jsonb := '{"instanceData":{"idInstance":7103123456},"messageData":{"typeMessage":"documentMessage","fileMessageData":{"downloadUrl":"https://do-media-7107.fra1.digitaloceanspaces.com/7103123456/a.pdf"}}}';
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK wa archive', 'qa-wa-archive-' || gen_random_uuid())
    RETURNING id INTO tenant;

  DELETE FROM vault.secrets WHERE name IN ('project_url', 'service_role_key');
  SELECT count(*) INTO queued_before FROM net.http_request_queue WHERE url LIKE '%/wa-media-archive';
  INSERT INTO public.chat_messages (tenant_id, provider, direction, message_text, raw_provider_data)
    VALUES (tenant, 'green_api', 'inbound', 'QA file', file);
  INSERT INTO wa_media_archive_results
    SELECT 'no vault secrets: nothing queued, row stored', count(*) = queued_before
    FROM net.http_request_queue WHERE url LIKE '%/wa-media-archive';

  PERFORM vault.create_secret('https://qa-project.example.test/', 'project_url');
  PERFORM vault.create_secret('qa-service-key', 'service_role_key');

  SELECT count(*) INTO queued_before FROM net.http_request_queue WHERE url LIKE '%/wa-media-archive';
  INSERT INTO public.chat_messages (tenant_id, provider, direction, message_text)
    VALUES (tenant, 'green_api', 'inbound', 'QA text only');
  INSERT INTO public.chat_messages (tenant_id, provider, direction, message_text, raw_provider_data)
    VALUES (tenant, 'manus_wa', 'inbound', 'QA manus', file);
  INSERT INTO wa_media_archive_results
    SELECT 'a text row or another provider queues nothing', count(*) = queued_before
    FROM net.http_request_queue WHERE url LIKE '%/wa-media-archive';

  INSERT INTO public.chat_messages (tenant_id, provider, direction, message_text, raw_provider_data)
    VALUES (tenant, 'green_api', 'inbound', 'QA file', file)
    RETURNING id INTO message;
  SELECT url, headers, body INTO request
    FROM net.http_request_queue WHERE url LIKE '%/wa-media-archive' ORDER BY id DESC LIMIT 1;
  INSERT INTO wa_media_archive_results VALUES
    ('a Green API file queues the wa-media-archive call',
      request.url = 'https://qa-project.example.test/functions/v1/wa-media-archive'),
    ('it sends the service key', request.headers ->> 'Authorization' = 'Bearer qa-service-key'),
    ('it names the tenant and message',
      convert_from(request.body, 'UTF8')::jsonb
        = jsonb_build_object('tenant_id', tenant, 'message_id', message));
END;
$test$;

INSERT INTO wa_media_archive_results VALUES
  ('members may not call the trigger function',
    NOT has_function_privilege('authenticated', 'public.wa_media_archive_on_insert()', 'EXECUTE'));

DO $$ BEGIN IF EXISTS (SELECT 1 FROM wa_media_archive_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'wa_media_archive_on_insert regression failed: %',
    (SELECT jsonb_agg(to_jsonb(r)) FROM wa_media_archive_results r WHERE passed IS NOT TRUE);
END IF; END $$;

ROLLBACK;
