-- A file at an outside URL (a Higgsfield or ElevenLabs render) kept by AIOS and handed back as a
-- link on the public API domain. The agents' cloud cannot reach those hosts, and Chrome cannot
-- upload files, so a project calls agent_url_file_link(tenant, url, name) with SQL. The RPC
-- checks the host against agent_url_file_hosts and asks the agent-url-file edge function to
-- download the file right away (render URLs expire). The function keeps it in the private
-- agent-url-files bucket under the tenant's folder, at most 200 MB, common video, image and audio
-- types only. The function follows at most two redirects, each to an allowed host.
-- The link is valid 1 to 14 days and redirects to a short signed URL of the kept file; a daily
-- run deletes expired files.

-- Hosts a file may be downloaded from: a name matches itself, a name that starts with a dot
-- matches every host under it. Service role only; change it with a migration.
CREATE TABLE IF NOT EXISTS public.agent_url_file_hosts (
  host text PRIMARY KEY CHECK (host ~ '^\.?[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  added_for text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_url_file_hosts ENABLE ROW LEVEL SECURITY;

-- One kept file and its link. Only a hash of the link's token is kept. Service role only.
CREATE TABLE IF NOT EXISTS public.agent_url_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  source_url text NOT NULL,
  bucket_id text NOT NULL DEFAULT 'agent-url-files'
    CHECK (bucket_id IN ('agent-url-files', 'carmen-media')),
  file_name text NOT NULL,
  requested_by text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'fetching', 'stored', 'failed', 'expired')),
  mime_type text,
  file_size bigint,
  bucket_path text,
  error text,
  token_hash text NOT NULL,
  request_id bigint,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, token_hash)
);

COMMENT ON TABLE public.agent_url_files IS
  'Files agents asked AIOS to keep from an outside URL (agent_url_file_link, agent-url-file). Service role only.';

CREATE INDEX IF NOT EXISTS agent_url_files_tenant_created_idx
  ON public.agent_url_files (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agent_url_files_expires_idx
  ON public.agent_url_files (expires_at)
  WHERE status IN ('stored', 'failed', 'pending', 'fetching');

ALTER TABLE public.agent_url_files ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.agent_url_file_hosts, public.agent_url_files FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.agent_url_file_hosts, public.agent_url_files TO service_role;

-- Private bucket: no storage policies, so only the service role reads and writes it. The types
-- are listed one by one: a wildcard would let SVG (script) be served from the API domain.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'agent-url-files', 'agent-url-files', false, 209715200,
  ARRAY[
    'video/mp4', 'video/quicktime', 'video/webm',
    'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Keeps the file at p_url for the tenant and returns its link, valid p_valid_days. Refuses a URL
-- that is not plain https on an allowed host, and more than 50 files a tenant a day.
CREATE OR REPLACE FUNCTION public.agent_url_file_link(
  p_tenant_id uuid,
  p_url text,
  p_file_name text DEFAULT NULL,
  p_requested_by text DEFAULT NULL,
  p_valid_days integer DEFAULT 14
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_url text := btrim(coalesce(p_url, ''));
  v_host text;
  v_name text;
  v_recent integer;
  v_base text;
  v_project_url text;
  v_bearer text;
  v_token text;
  v_id uuid;
  v_expires timestamptz;
  v_req bigint;
BEGIN
  IF p_valid_days IS NULL OR p_valid_days < 1 OR p_valid_days > 14 THEN
    RAISE EXCEPTION 'agent_url_file_link: p_valid_days must be between 1 and 14';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = p_tenant_id) THEN
    RAISE EXCEPTION 'agent_url_file_link: tenant % not found', p_tenant_id;
  END IF;

  -- Plain https, no user info or port, at most 2048 characters.
  v_host := lower(substring(v_url FROM '^https://([a-zA-Z0-9.-]+)(/|$)'));
  IF length(v_url) > 2048 OR v_host IS NULL THEN
    RAISE EXCEPTION 'agent_url_file_link: the URL must be https://<host>/... without a port or user';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.agent_url_file_hosts AS h
    WHERE h.host = v_host
       OR (left(h.host, 1) = '.' AND right(v_host, length(h.host)) = h.host)
  ) THEN
    RAISE EXCEPTION 'agent_url_file_link: host % is not allowed', v_host
      USING HINT = 'Allowed hosts are in agent_url_file_hosts; adding one is a migration.';
  END IF;

  -- The name the file is kept under: the one given, else the URL's last path segment.
  v_name := regexp_replace(
    coalesce(nullif(btrim(p_file_name), ''),
             substring(v_url FROM '/([^/?#]+)(\?|#|$)'),
             'file'),
    '[^A-Za-z0-9._-]+', '_', 'g');
  v_name := left(ltrim(v_name, '.'), 120);
  IF v_name = '' THEN
    v_name := 'file';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('agent_url_file_link:' || p_tenant_id));
  SELECT count(*) INTO v_recent
  FROM public.agent_url_files
  WHERE tenant_id = p_tenant_id AND created_at > now() - interval '1 day';
  IF v_recent >= 50 THEN
    RAISE EXCEPTION 'agent_url_file_link: the tenant already kept 50 files in the last day';
  END IF;

  -- Links go out on the public API domain only, never on <ref>.supabase.co.
  SELECT decrypted_secret INTO v_base
  FROM vault.decrypted_secrets WHERE name = 'public_api_url' LIMIT 1;
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets WHERE name = 'project_url' LIMIT 1;
  SELECT decrypted_secret INTO v_bearer
  FROM vault.decrypted_secrets WHERE name = 'claude_mcp_bearer' LIMIT 1;
  IF coalesce(v_base, '') = '' OR coalesce(v_project_url, '') = '' OR coalesce(v_bearer, '') = '' THEN
    RAISE EXCEPTION 'agent_url_file_link: vault secrets public_api_url / project_url / claude_mcp_bearer are missing';
  END IF;

  -- Two random UUIDs: 244 random bits, hex only, so the token needs no URL escaping.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_expires := now() + make_interval(days => p_valid_days);

  INSERT INTO public.agent_url_files (
    tenant_id, source_url, file_name, requested_by, token_hash, expires_at
  ) VALUES (
    p_tenant_id, v_url, v_name, p_requested_by,
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_expires
  ) RETURNING id INTO v_id;

  SELECT net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/agent-url-file',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_bearer
    ),
    body := jsonb_build_object('file_id', v_id),
    timeout_milliseconds := 300000
  ) INTO v_req;

  UPDATE public.agent_url_files SET request_id = v_req WHERE id = v_id;

  RETURN jsonb_build_object(
    'file_id', v_id,
    'status', 'pending',
    'link', rtrim(v_base, '/') || '/functions/v1/agent-url-file?tenant=' || p_tenant_id || '&t=' || v_token,
    'expires_at', v_expires
  );
END;
$$;

REVOKE ALL ON FUNCTION public.agent_url_file_link(uuid, text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_url_file_link(uuid, text, text, text, integer) TO service_role;

COMMENT ON FUNCTION public.agent_url_file_link(uuid, text, text, text, integer) IS
  'Keeps the file at an allowed https URL for the tenant (agent-url-file downloads it) and returns {file_id, link, expires_at}. Check agent_url_file_status(tenant, file_id) until stored before sharing the link. Service role only.';

-- A kept file of the tenant and its state: pending, fetching, stored (with type and size), failed
-- (with the reason; a download that has not finished in 15 minutes counts as failed) or expired.
CREATE OR REPLACE FUNCTION public.agent_url_file_status(p_tenant_id uuid, p_file_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT jsonb_build_object(
    'file_id', f.id,
    'status', CASE
      WHEN f.status IN ('pending', 'fetching') AND f.updated_at < now() - interval '15 minutes'
        THEN 'failed'
      ELSE f.status
    END,
    'file_name', f.file_name,
    'mime_type', f.mime_type,
    'file_size', f.file_size,
    'error', CASE
      WHEN f.status IN ('pending', 'fetching') AND f.updated_at < now() - interval '15 minutes'
        THEN 'the download did not finish'
      ELSE f.error
    END,
    'expires_at', f.expires_at
  )
  FROM public.agent_url_files AS f
  WHERE f.id = p_file_id AND f.tenant_id = p_tenant_id;
$$;

REVOKE ALL ON FUNCTION public.agent_url_file_status(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_url_file_status(uuid, uuid) TO service_role;

-- A link, valid p_valid_days, to a file the tenant already keeps in carmen-media under
-- project-files/<tenant>/ (files projects saved there). Nothing is copied or downloaded; the
-- daily cleanup never deletes these files, it only ends the link.
CREATE OR REPLACE FUNCTION public.agent_storage_file_link(
  p_tenant_id uuid,
  p_path text,
  p_requested_by text DEFAULT NULL,
  p_valid_days integer DEFAULT 14
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_path text := btrim(coalesce(p_path, ''));
  v_object storage.objects%ROWTYPE;
  v_base text;
  v_token text;
  v_id uuid;
  v_expires timestamptz;
BEGIN
  IF p_valid_days IS NULL OR p_valid_days < 1 OR p_valid_days > 14 THEN
    RAISE EXCEPTION 'agent_storage_file_link: p_valid_days must be between 1 and 14';
  END IF;

  -- Only the tenant's own project files, and no path tricks.
  IF left(v_path, length('project-files/' || p_tenant_id || '/')) <> 'project-files/' || p_tenant_id || '/'
     OR v_path ~ '(^|/)\.\.?(/|$)' THEN
    RAISE EXCEPTION 'agent_storage_file_link: the path must be project-files/<tenant>/...';
  END IF;

  SELECT * INTO v_object
  FROM storage.objects
  WHERE bucket_id = 'carmen-media' AND name = v_path;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'agent_storage_file_link: no file % in carmen-media', v_path;
  END IF;

  SELECT decrypted_secret INTO v_base
  FROM vault.decrypted_secrets WHERE name = 'public_api_url' LIMIT 1;
  IF coalesce(v_base, '') = '' THEN
    RAISE EXCEPTION 'agent_storage_file_link: vault secret public_api_url is missing';
  END IF;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_expires := now() + make_interval(days => p_valid_days);

  INSERT INTO public.agent_url_files (
    tenant_id, source_url, bucket_id, file_name, requested_by, status,
    mime_type, file_size, bucket_path, token_hash, expires_at
  ) VALUES (
    p_tenant_id, 'storage://carmen-media/' || v_path, 'carmen-media',
    left(regexp_replace(substring(v_path FROM '[^/]+$'), '[^A-Za-z0-9._-]+', '_', 'g'), 120),
    p_requested_by, 'stored',
    v_object.metadata->>'mimetype', (v_object.metadata->>'size')::bigint, v_path,
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_expires
  ) RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'file_id', v_id,
    'status', 'stored',
    'link', rtrim(v_base, '/') || '/functions/v1/agent-url-file?tenant=' || p_tenant_id || '&t=' || v_token,
    'expires_at', v_expires
  );
END;
$$;

REVOKE ALL ON FUNCTION public.agent_storage_file_link(uuid, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_storage_file_link(uuid, text, text, integer) TO service_role;

-- Daily at 03:30 UTC: agent-url-file deletes the files whose links expired.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'agent-url-file cleanup cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'agent-url-file-cleanup') THEN
    RAISE NOTICE 'agent-url-file cleanup cron: already scheduled, left unchanged';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'agent-url-file-cleanup',
    '30 3 * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/agent-url-file',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'claude_mcp_bearer'
          )
        ),
        body := '{"cleanup": true}'::jsonb,
        timeout_milliseconds := 120000
      );
    $cron$
  );
END;
$$;
