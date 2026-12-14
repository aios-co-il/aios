-- agent_url_file_link (20261214200000_agent_url_files): keeps a file from an allowed https host
-- for a tenant, queues its download, and returns a link on the public API domain whose token is
-- stored only as a hash; other hosts, ports, user info and unknown tenants are refused, and only
-- the service role may call it. Synthetic rows; rolls back.
BEGIN;
CREATE TEMP TABLE agent_url_file_results (test text, passed boolean) ON COMMIT DROP;

DO $test$
DECLARE
  tenant uuid;
  result jsonb;
  token text;
  queued_before bigint;
  failure text;
  bad text;
BEGIN
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK url file', 'qa-url-file-' || gen_random_uuid())
    RETURNING id INTO tenant;

  DELETE FROM vault.secrets WHERE name IN ('public_api_url', 'project_url', 'claude_mcp_bearer');
  PERFORM vault.create_secret('https://api.example.test/', 'public_api_url');
  PERFORM vault.create_secret('https://ref.supabase.co', 'project_url');
  PERFORM vault.create_secret('test-bearer', 'claude_mcp_bearer');
  INSERT INTO public.agent_url_file_hosts (host, added_for)
    VALUES ('cdn.example.test', 'QA'), ('.files.example.test', 'QA');

  SELECT count(*) INTO queued_before FROM net.http_request_queue;
  result := public.agent_url_file_link(tenant, 'https://cdn.example.test/out/render%201.mp4?sig=x', NULL, 'qa');
  token := substring(result->>'link' FROM '&t=([0-9a-f]+)$');
  INSERT INTO agent_url_file_results VALUES
    ('link is on the public domain and names the tenant',
      result->>'link' LIKE 'https://api.example.test/functions/v1/agent-url-file?tenant=' || tenant || '&t=%'),
    ('token is 64 hex characters', length(token) = 64),
    ('only the token hash is stored, with a 14-day expiry and a safe name',
      EXISTS (
        SELECT 1 FROM public.agent_url_files
        WHERE id = (result->>'file_id')::uuid AND tenant_id = tenant AND status = 'pending'
          AND token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex')
          AND file_name = 'render_201.mp4'
          AND expires_at BETWEEN now() + interval '13 days 23 hours' AND now() + interval '14 days 1 hour'
      )),
    ('the download is queued once',
      (SELECT count(*) FROM net.http_request_queue) = queued_before + 1),
    ('a host under an allowed domain is accepted',
      public.agent_url_file_link(tenant, 'https://a.files.example.test/x.png', 'pic.png') ? 'link');

  FOREACH bad IN ARRAY ARRAY[
    'http://cdn.example.test/x.mp4',
    'https://evil.example.test/x.mp4',
    'https://cdn.example.test.evil.test/x.mp4',
    'https://cdn.example.test:8443/x.mp4',
    'https://user@cdn.example.test/x.mp4',
    'https://files.example.test/x.mp4'
  ] LOOP
    BEGIN
      PERFORM public.agent_url_file_link(tenant, bad);
      failure := 'no error';
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS failure = MESSAGE_TEXT;
    END;
    INSERT INTO agent_url_file_results VALUES
      ('refused: ' || bad, failure LIKE 'agent_url_file_link: %' AND failure <> 'no error');
  END LOOP;

  BEGIN
    PERFORM public.agent_url_file_link(gen_random_uuid(), 'https://cdn.example.test/x.mp4');
    failure := 'no error';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS failure = MESSAGE_TEXT;
  END;
  INSERT INTO agent_url_file_results VALUES
    ('an unknown tenant is refused', failure LIKE 'agent_url_file_link: tenant % not found');

  -- Its own statement: rows the RPC inserts are not visible to the statement that calls it.
  PERFORM public.agent_url_file_link(tenant, 'https://cdn.example.test/x', '..');
  -- A project file already in carmen-media: linked in place, only under the tenant's own folder.
  INSERT INTO storage.buckets (id, name, public) VALUES ('carmen-media', 'carmen-media', false)
    ON CONFLICT (id) DO NOTHING;
  INSERT INTO storage.objects (bucket_id, name, metadata) VALUES
    ('carmen-media', 'project-files/' || tenant || '/clip.mp4', '{"mimetype": "video/mp4", "size": 1234}'),
    ('carmen-media', 'project-files/' || gen_random_uuid() || '/other.mp4', '{"mimetype": "video/mp4", "size": 1}');
  result := public.agent_storage_file_link(tenant, 'project-files/' || tenant || '/clip.mp4', 'qa');
  INSERT INTO agent_url_file_results VALUES
    ('a project file gets a stored link on the public domain',
      result->>'status' = 'stored'
      AND result->>'link' LIKE 'https://api.example.test/functions/v1/agent-url-file?tenant=' || tenant || '&t=%');
  INSERT INTO agent_url_file_results VALUES
    ('the link row points at carmen-media in place',
      EXISTS (SELECT 1 FROM public.agent_url_files
              WHERE id = (result->>'file_id')::uuid AND bucket_id = 'carmen-media'
                AND bucket_path = 'project-files/' || tenant || '/clip.mp4' AND file_size = 1234));

  FOREACH bad IN ARRAY ARRAY[
    'project-files/' || gen_random_uuid() || '/other.mp4',
    'project-files/' || tenant || '/../x.mp4',
    'project-files/' || tenant || '/missing.mp4'
  ] LOOP
    BEGIN
      PERFORM public.agent_storage_file_link(tenant, bad);
      failure := 'no error';
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS failure = MESSAGE_TEXT;
    END;
    INSERT INTO agent_url_file_results VALUES
      ('project file refused: ' || bad, failure LIKE 'agent_storage_file_link: %');
  END LOOP;

  result := public.agent_url_file_link(tenant, 'https://cdn.example.test/again.mp4');

  INSERT INTO agent_url_file_results VALUES
    ('status reports the pending file',
      public.agent_url_file_status(tenant, (result->>'file_id')::uuid)->>'status' = 'pending'),
    ('status of another tenant''s file is empty',
      public.agent_url_file_status(gen_random_uuid(), (result->>'file_id')::uuid) IS NULL),
    ('a dot-only name is replaced',
      EXISTS (SELECT 1 FROM public.agent_url_files WHERE tenant_id = tenant AND file_name = 'file')),
    ('only the five accepted files were recorded',
      (SELECT count(*) FROM public.agent_url_files WHERE tenant_id = tenant) = 5);
END;
$test$;

INSERT INTO agent_url_file_results VALUES
  ('anon may not call it',
    NOT has_function_privilege('anon', 'public.agent_url_file_link(uuid,text,text,text,integer)', 'EXECUTE')),
  ('authenticated may not call it',
    NOT has_function_privilege('authenticated', 'public.agent_url_file_link(uuid,text,text,text,integer)', 'EXECUTE')),
  ('service_role may call it',
    has_function_privilege('service_role', 'public.agent_url_file_link(uuid,text,text,text,integer)', 'EXECUTE')),
  ('members may not read status',
    NOT has_function_privilege('authenticated', 'public.agent_url_file_status(uuid,uuid)', 'EXECUTE')),
  ('members may not link project files',
    NOT has_function_privilege('authenticated', 'public.agent_storage_file_link(uuid,text,text,integer)', 'EXECUTE')),
  ('members cannot read the files table',
    NOT has_table_privilege('authenticated', 'public.agent_url_files', 'SELECT')),
  ('members cannot change the host list',
    NOT has_table_privilege('authenticated', 'public.agent_url_file_hosts', 'INSERT')),
  ('the bucket is private, takes mp4 and refuses SVG',
    EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'agent-url-files' AND NOT public
            AND NOT ('image/svg+xml' = ANY (allowed_mime_types))
            AND 'video/mp4' = ANY (allowed_mime_types)));

DO $$ BEGIN IF EXISTS (SELECT 1 FROM agent_url_file_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'agent_url_file_link regression failed: %',
    (SELECT jsonb_agg(to_jsonb(r)) FROM agent_url_file_results r WHERE passed IS NOT TRUE);
END IF; END $$;

ROLLBACK;
