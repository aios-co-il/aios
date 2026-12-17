-- Tenant Grok Bot for meeting summaries: Vault webhook secrets, dispatch jobs, MCP RPCs.
-- Triggers: trg_tenant_meeting_summary_grok_drop_secret, trg_meeting_summary_grok_jobs_updated_at.
-- Depends on kick_internal_function allowlist extension. Needs David migration approval.

CREATE TABLE IF NOT EXISTS public.tenant_meeting_summary_grok (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants (id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  fallback_minutes integer NOT NULL DEFAULT 15,
  grok_webhook_url text,
  grok_webhook_secret_id uuid,
  grok_webhook_auth text,
  grok_webhook_signature_header text,
  grok_webhook_secret_last4 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_meeting_summary_grok_fallback_chk
    CHECK (fallback_minutes BETWEEN 5 AND 120),
  CONSTRAINT tenant_meeting_summary_grok_url_chk
    CHECK (
      grok_webhook_url IS NULL
      OR (
        grok_webhook_url ~ '^https://'
        AND length(grok_webhook_url) BETWEEN 12 AND 2048
      )
    ),
  CONSTRAINT tenant_meeting_summary_grok_auth_chk
    CHECK (grok_webhook_auth IS NULL OR grok_webhook_auth IN ('bearer', 'hmac'))
);

COMMENT ON TABLE public.tenant_meeting_summary_grok IS
  'Per-tenant Grok Bot routine for meeting summaries (מסכם פגישות). Webhook hits api2.cursor.sh only; secrets in Vault.';

CREATE TABLE IF NOT EXISTS public.meeting_summary_grok_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  recording_id uuid NOT NULL,
  summary_job jsonb NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  dispatched_at timestamptz,
  webhook_run_id text,
  submitted_payload jsonb,
  submitted_at timestamptz,
  token_consumed_at timestamptz,
  fallback_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meeting_summary_grok_jobs_recording_fkey
    FOREIGN KEY (tenant_id, recording_id)
    REFERENCES public.zoom_recordings (tenant_id, id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS meeting_summary_grok_jobs_open_recording_uniq
  ON public.meeting_summary_grok_jobs (tenant_id, recording_id)
  WHERE completed_at IS NULL AND fallback_at IS NULL AND token_consumed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_meeting_summary_grok_jobs_fallback
  ON public.meeting_summary_grok_jobs (dispatched_at)
  WHERE submitted_at IS NULL AND fallback_at IS NULL AND dispatched_at IS NOT NULL;

ALTER TABLE public.tenant_meeting_summary_grok ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_summary_grok_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_meeting_summary_grok_tenant_read
  ON public.tenant_meeting_summary_grok FOR SELECT TO authenticated
  USING (tenant_id = public.get_user_tenant_id());

CREATE POLICY tenant_meeting_summary_grok_tenant_write
  ON public.tenant_meeting_summary_grok FOR ALL TO authenticated
  USING (tenant_id = public.get_user_tenant_id())
  WITH CHECK (tenant_id = public.get_user_tenant_id());

REVOKE ALL ON public.meeting_summary_grok_jobs FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.tenant_meeting_summary_grok FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.tenant_meeting_summary_grok TO authenticated;
REVOKE SELECT (grok_webhook_secret_id) ON public.tenant_meeting_summary_grok FROM authenticated;
GRANT ALL ON public.tenant_meeting_summary_grok TO service_role;
GRANT ALL ON public.meeting_summary_grok_jobs TO service_role;

CREATE OR REPLACE FUNCTION public.tenant_meeting_summary_grok_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenant_meeting_summary_grok_updated_at ON public.tenant_meeting_summary_grok;
CREATE TRIGGER trg_tenant_meeting_summary_grok_updated_at
  BEFORE UPDATE ON public.tenant_meeting_summary_grok
  FOR EACH ROW EXECUTE FUNCTION public.tenant_meeting_summary_grok_touch_updated_at();

DROP TRIGGER IF EXISTS trg_meeting_summary_grok_jobs_updated_at ON public.meeting_summary_grok_jobs;
CREATE TRIGGER trg_meeting_summary_grok_jobs_updated_at
  BEFORE UPDATE ON public.meeting_summary_grok_jobs
  FOR EACH ROW EXECUTE FUNCTION public.tenant_meeting_summary_grok_touch_updated_at();

-- Vault helpers (service role only).

CREATE OR REPLACE FUNCTION public.tenant_meeting_summary_grok_secret_set(
  p_tenant_id uuid,
  p_secret text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
DECLARE
  v_secret_id uuid;
BEGIN
  IF p_secret IS NULL OR length(btrim(p_secret)) = 0 THEN
    RAISE EXCEPTION 'secret is empty';
  END IF;

  INSERT INTO public.tenant_meeting_summary_grok (tenant_id)
  VALUES (p_tenant_id)
  ON CONFLICT (tenant_id) DO NOTHING;

  SELECT grok_webhook_secret_id INTO v_secret_id
  FROM public.tenant_meeting_summary_grok
  WHERE tenant_id = p_tenant_id
  FOR UPDATE;

  IF v_secret_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM vault.secrets WHERE id = v_secret_id) THEN
    PERFORM vault.update_secret(v_secret_id, btrim(p_secret));
  ELSE
    v_secret_id := vault.create_secret(
      btrim(p_secret),
      'tenant_meeting_summary_grok_' || p_tenant_id::text || '_' || extract(epoch FROM clock_timestamp())::bigint::text,
      'Grok Bot webhook secret for tenant meeting summaries'
    );
  END IF;

  UPDATE public.tenant_meeting_summary_grok
  SET grok_webhook_secret_id = v_secret_id,
      grok_webhook_secret_last4 = right(btrim(p_secret), 4)
  WHERE tenant_id = p_tenant_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.tenant_meeting_summary_grok_secret_get(p_tenant_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
  SELECT ds.decrypted_secret
  FROM public.tenant_meeting_summary_grok g
  JOIN vault.decrypted_secrets ds ON ds.id = g.grok_webhook_secret_id
  WHERE g.tenant_id = p_tenant_id;
$$;

CREATE OR REPLACE FUNCTION public.tenant_meeting_summary_grok_secret_delete(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
DECLARE
  v_secret_id uuid;
BEGIN
  SELECT grok_webhook_secret_id INTO v_secret_id
  FROM public.tenant_meeting_summary_grok
  WHERE tenant_id = p_tenant_id
  FOR UPDATE;

  UPDATE public.tenant_meeting_summary_grok
  SET grok_webhook_secret_id = NULL,
      grok_webhook_secret_last4 = NULL
  WHERE tenant_id = p_tenant_id;

  IF v_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = v_secret_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.tenant_meeting_summary_grok_drop_secret()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
BEGIN
  IF OLD.grok_webhook_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = OLD.grok_webhook_secret_id;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenant_meeting_summary_grok_drop_secret ON public.tenant_meeting_summary_grok;
CREATE TRIGGER trg_tenant_meeting_summary_grok_drop_secret
  AFTER DELETE ON public.tenant_meeting_summary_grok
  FOR EACH ROW EXECUTE FUNCTION public.tenant_meeting_summary_grok_drop_secret();

CREATE OR REPLACE FUNCTION public.meeting_summary_grok_token_hash(p_token text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT encode(extensions.digest(btrim(p_token), 'sha256'), 'hex');
$$;

-- Creates a dispatch job and returns a one-time token (service_role only).
CREATE OR REPLACE FUNCTION public.meeting_summary_grok_job_start(
  p_tenant_id uuid,
  p_recording_id uuid,
  p_summary_job jsonb,
  p_context jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_token text;
  v_id uuid;
  v_expires timestamptz;
  v_fallback int;
BEGIN
  IF coalesce(auth.jwt() ->> 'role', auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.zoom_recordings z
    WHERE z.tenant_id = p_tenant_id AND z.id = p_recording_id
  ) THEN
    RAISE EXCEPTION 'recording not in tenant';
  END IF;

  SELECT coalesce(g.fallback_minutes, 15)
  INTO v_fallback
  FROM public.tenant_meeting_summary_grok g
  WHERE g.tenant_id = p_tenant_id AND g.enabled;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'grok meeting summary not enabled';
  END IF;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires := now() + make_interval(mins => greatest(v_fallback + 15, 30));

  INSERT INTO public.meeting_summary_grok_jobs (
    tenant_id, recording_id, summary_job, context, token_hash, expires_at
  )
  VALUES (
    p_tenant_id,
    p_recording_id,
    p_summary_job,
    coalesce(p_context, '{}'::jsonb),
    public.meeting_summary_grok_token_hash(v_token),
    v_expires
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('job_id', v_id, 'job_token', v_token, 'expires_at', v_expires);
END;
$$;

CREATE OR REPLACE FUNCTION public.meeting_summary_grok_job_validate(
  p_job_id uuid,
  p_token text
)
RETURNS public.meeting_summary_grok_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_row public.meeting_summary_grok_jobs;
  v_hash text;
BEGIN
  v_hash := public.meeting_summary_grok_token_hash(p_token);
  SELECT * INTO v_row
  FROM public.meeting_summary_grok_jobs j
  WHERE j.id = p_job_id AND j.token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid job or token';
  END IF;
  IF v_row.token_consumed_at IS NOT NULL THEN
    RAISE EXCEPTION 'token already used';
  END IF;
  IF v_row.expires_at < now() THEN
    RAISE EXCEPTION 'token expired';
  END IF;
  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_meeting_summary_job(
  p_job_id uuid,
  p_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_row public.meeting_summary_grok_jobs;
BEGIN
  v_row := public.meeting_summary_grok_job_validate(p_job_id, p_token);
  RETURN jsonb_build_object(
    'job_id', v_row.id,
    'tenant_id', v_row.tenant_id,
    'recording_id', v_row.recording_id,
    'summary_job', v_row.summary_job,
    'context', v_row.context,
    'expires_at', v_row.expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_meeting_summary(
  p_job_id uuid,
  p_token text,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_row public.meeting_summary_grok_jobs;
  v_tenant uuid;
  v_client uuid;
  v_summary text;
  v_member uuid;
  v_task jsonb;
  v_i int;
BEGIN
  v_row := public.meeting_summary_grok_job_validate(p_job_id, p_token);
  v_tenant := v_row.tenant_id;

  v_client := nullif(btrim(p_payload ->> 'client_id'), '')::uuid;
  IF v_client IS NULL THEN
    RAISE EXCEPTION 'client_id required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.tenant_id = v_tenant AND c.id = v_client
  ) THEN
    RAISE EXCEPTION 'client not in tenant';
  END IF;

  v_summary := nullif(btrim(p_payload ->> 'summary_md'), '');
  IF v_summary IS NULL THEN
    RAISE EXCEPTION 'summary_md required';
  END IF;

  IF p_payload ? 'tasks' AND jsonb_typeof(p_payload -> 'tasks') = 'array' THEN
    FOR v_i IN 0..(jsonb_array_length(p_payload -> 'tasks') - 1) LOOP
      v_task := p_payload -> 'tasks' -> v_i;
      v_member := nullif(btrim(v_task ->> 'owner_member_id'), '')::uuid;
      IF v_member IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.campaigners c
        WHERE c.tenant_id = v_tenant AND c.id = v_member AND c.active
      ) THEN
        RAISE EXCEPTION 'owner_member_id not in tenant';
      END IF;
    END LOOP;
  END IF;

  UPDATE public.meeting_summary_grok_jobs
  SET submitted_payload = p_payload,
      submitted_at = now(),
      token_consumed_at = now()
  WHERE id = v_row.id;

  PERFORM public.kick_internal_function(
    'meeting-summary-grok-persist',
    jsonb_build_object('job_id', v_row.id)
  );

  RETURN jsonb_build_object('ok', true, 'job_id', v_row.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_meeting_summary_grok_fallback(
  p_now timestamptz DEFAULT now()
)
RETURNS public.meeting_summary_grok_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_row public.meeting_summary_grok_jobs;
  v_fb int;
BEGIN
  SELECT j.* INTO v_row
  FROM public.meeting_summary_grok_jobs j
  JOIN public.tenant_meeting_summary_grok g ON g.tenant_id = j.tenant_id
  WHERE j.submitted_at IS NULL
    AND j.fallback_at IS NULL
    AND j.dispatched_at IS NOT NULL
    AND j.dispatched_at < p_now - make_interval(mins => g.fallback_minutes)
  ORDER BY j.dispatched_at
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.meeting_summary_grok_jobs
  SET fallback_at = p_now
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Extend kick allowlist for grok persist + fallback sweep.
CREATE OR REPLACE FUNCTION public.kick_internal_function(p_function text, p_body jsonb)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, net, vault
AS $$
DECLARE
  project_url text;
  worker_secret text;
  request_id bigint;
BEGIN
  IF coalesce(auth.jwt() ->> 'role', auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  IF p_function NOT IN (
    'cron-sync-google-ads',
    'cron-sync-facebook-insights',
    'cron-sync-facebook-ecommerce',
    'cron-sync-google-analytics',
    'carmen-reconcile-worker',
    'meeting-bot-store-video',
    'meeting-summary-grok-persist',
    'meeting-summary-grok-sweep'
  ) THEN
    RAISE EXCEPTION 'invalid function';
  END IF;

  SELECT decrypted_secret INTO project_url
  FROM vault.decrypted_secrets
  WHERE name IN ('SUPABASE_URL', 'supabase_url', 'project_url')
  ORDER BY CASE name WHEN 'SUPABASE_URL' THEN 0 WHEN 'supabase_url' THEN 1 ELSE 2 END
  LIMIT 1;

  SELECT decrypted_secret INTO worker_secret
  FROM vault.decrypted_secrets
  WHERE name IN ('service_role_key', 'SUPABASE_SERVICE_ROLE_KEY')
  ORDER BY CASE name WHEN 'service_role_key' THEN 0 ELSE 1 END
  LIMIT 1;

  IF project_url IS NULL OR worker_secret IS NULL OR worker_secret = '' THEN
    RAISE EXCEPTION 'kick secrets missing';
  END IF;

  SELECT net.http_post(
    url := rtrim(project_url, '/') || '/functions/v1/' || p_function,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || worker_secret
    ),
    body := coalesce(p_body, '{}'::jsonb),
    timeout_milliseconds := 150000
  ) INTO request_id;

  RETURN request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.tenant_meeting_summary_grok_secret_set(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tenant_meeting_summary_grok_secret_get(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tenant_meeting_summary_grok_secret_delete(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.meeting_summary_grok_job_start(uuid, uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.meeting_summary_grok_job_validate(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_meeting_summary_job(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_meeting_summary(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_meeting_summary_grok_fallback(timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.meeting_summary_grok_token_hash(text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.tenant_meeting_summary_grok_secret_set(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.tenant_meeting_summary_grok_secret_get(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.tenant_meeting_summary_grok_secret_delete(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.meeting_summary_grok_job_start(uuid, uuid, jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_meeting_summary_job(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.submit_meeting_summary(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_meeting_summary_grok_fallback(timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.meeting_summary_grok_job_validate(uuid, text) TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'meeting-summary-grok-sweep') THEN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
      PERFORM cron.schedule(
        'meeting-summary-grok-sweep',
        '*/5 * * * *',
        $cron$
        select public.kick_internal_function('meeting-summary-grok-sweep', '{}'::jsonb);
        $cron$
      );
    ELSE
      RAISE NOTICE 'meeting-summary-grok-sweep cron: pg_cron missing, skipped';
    END IF;
  END IF;
END $$;