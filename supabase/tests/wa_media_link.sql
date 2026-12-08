-- wa_media_link (20261208140000_wa_media_links): a link to the media of one message of the
-- tenant, on the public API domain, stored only as a hash; another tenant's message is refused,
-- and only the service role may call it. Synthetic rows; rolls back.
BEGIN;
CREATE TEMP TABLE wa_media_link_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid;
  other uuid;
  message uuid;
  link text;
  token text;
  failure text;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK wa media', 'qa-wa-media-' || gen_random_uuid())
    RETURNING id INTO tenant;
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK wa media other', 'qa-wa-media-other-' || gen_random_uuid())
    RETURNING id INTO other;
  INSERT INTO public.chat_messages (tenant_id, provider, direction, message_text)
    VALUES (tenant, 'green_api', 'inbound', 'QA picture')
    RETURNING id INTO message;

  DELETE FROM vault.secrets WHERE name IN ('public_api_url', 'project_url');
  PERFORM vault.create_secret('https://api.example.test/', 'public_api_url');

  link := public.wa_media_link(tenant, message, 10);
  token := substring(link FROM '&t=([0-9a-f]+)$');
  INSERT INTO wa_media_link_results VALUES
    ('link is on the public domain and names the tenant',
      link LIKE 'https://api.example.test/functions/v1/wa-media?tenant=' || tenant || '&t=%'),
    ('token is 64 hex characters', length(token) = 64),
    ('only the token hash is stored',
      EXISTS (
        SELECT 1 FROM public.wa_media_links
        WHERE tenant_id = tenant AND message_id = message
          AND token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex')
          AND expires_at BETWEEN now() + interval '9 minutes' AND now() + interval '11 minutes'
      )),
    ('the token itself is not stored',
      NOT EXISTS (SELECT 1 FROM public.wa_media_links WHERE token_hash = token));

  BEGIN
    PERFORM public.wa_media_link(other, message);
    failure := 'no error';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS failure = MESSAGE_TEXT;
  END;
  INSERT INTO wa_media_link_results VALUES
    ('another tenant''s message is refused', failure = 'message not found for this tenant'),
    ('no link row for the other tenant',
      NOT EXISTS (SELECT 1 FROM public.wa_media_links WHERE tenant_id = other));

  BEGIN
    PERFORM public.wa_media_link(tenant, message, 5000);
    failure := 'no error';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS failure = MESSAGE_TEXT;
  END;
  INSERT INTO wa_media_link_results VALUES
    ('a link longer than a day is refused', failure LIKE 'p_valid_minutes must be%');

  DELETE FROM vault.secrets WHERE name = 'public_api_url';
  PERFORM vault.create_secret('https://ref.supabase.co', 'project_url');
  INSERT INTO wa_media_link_results VALUES
    ('without public_api_url the project address is used',
      public.wa_media_link(tenant, message) LIKE 'https://ref.supabase.co/functions/v1/wa-media?%');
END;
$test$;

INSERT INTO wa_media_link_results VALUES
  ('anon may not call it',
    NOT has_function_privilege('anon', 'public.wa_media_link(uuid,uuid,integer)', 'EXECUTE')),
  ('authenticated may not call it',
    NOT has_function_privilege('authenticated', 'public.wa_media_link(uuid,uuid,integer)', 'EXECUTE')),
  ('service_role may call it',
    has_function_privilege('service_role', 'public.wa_media_link(uuid,uuid,integer)', 'EXECUTE')),
  ('members cannot read the link table',
    NOT has_table_privilege('authenticated', 'public.wa_media_links', 'SELECT')),
  ('members cannot read the kept media table',
    NOT has_table_privilege('authenticated', 'public.wa_message_media', 'SELECT')),
  ('the media bucket is private',
    EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'wa-media' AND NOT public));

DO $$ BEGIN IF EXISTS (SELECT 1 FROM wa_media_link_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'wa_media_link regression failed: %',
    (SELECT jsonb_agg(to_jsonb(r)) FROM wa_media_link_results r WHERE passed IS NOT TRUE);
END IF; END $$;

ROLLBACK;
