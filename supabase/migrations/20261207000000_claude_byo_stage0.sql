-- AIOS × Claude, stage 0: AIOS wakes a tenant's own Claude scheduled task ("routine") by POSTing to its API trigger (/fire). The
-- routine runs on the tenant's Claude account and answers through AIOS.
--
-- Additive only, beside the existing paths: claude_session_messages, the claude-session
-- worker, claude-notify and carmen_project_routes (aios#1624) are untouched.
--
-- tenant_claude_settings: the per-org switch claude_byo_enabled, off by default.
-- tenant_claude_links:    one Claude routine per org user. The fire URL and token live only in
--                         Supabase Vault; the row holds the Vault secret names.
-- tenant_claude_routes:   wake words and allowed WhatsApp phones per link; delivery
--                         'routine_fire' (this path) or 'cli_session' (the #1624 path).
-- claude_fire_log:        one row per fire: source, a short preview, HTTP status, session, timing.
-- tenant_pa_memory:       the PA's lasting memory per org, since every fire opens a new session.
--
-- claude_routine_fire(link, text, source) sends the POST with pg_net and logs it;
-- claude_fire_log_collect() fills each pending row from pg_net's response and marks a pending
-- link active after its first successful fire. Both are service-role only; stage 0 calls the
-- collector by hand, and the worker that calls both comes with stage 1. A link can name only Vault secrets called claude_fire_url_* and
-- claude_fire_token_*, so a fire never sends another Vault secret anywhere.
--
-- Triggers fired: the updated_at triggers below on UPDATE of the new tables.
-- No existing row or table changes. Safe to re-run.

CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── tenant_claude_settings ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.tenant_claude_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  claude_byo_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.tenant_claude_settings IS
  'Per-org switch for AIOS × Claude (BYO Claude). No row = off.';

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_tenant_claude_settings_updated_at ON public.tenant_claude_settings;
CREATE TRIGGER trg_tenant_claude_settings_updated_at
  BEFORE UPDATE ON public.tenant_claude_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_claude_settings ENABLE ROW LEVEL SECURITY;

-- Members read their own org's switch; a super admin also reads the org they act in.
DROP POLICY IF EXISTS tenant_claude_settings_select ON public.tenant_claude_settings;
CREATE POLICY tenant_claude_settings_select
  ON public.tenant_claude_settings
  FOR SELECT TO authenticated
  USING (
    public.user_is_tenant_member(tenant_id)
    OR (
      public.is_super_admin((SELECT auth.uid()))
      AND tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

-- Only a super admin turns the switch on or off, in an org they belong to or act in.
DROP POLICY IF EXISTS tenant_claude_settings_write ON public.tenant_claude_settings;
CREATE POLICY tenant_claude_settings_write
  ON public.tenant_claude_settings
  FOR ALL TO authenticated
  USING (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  )
  WITH CHECK (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

-- authenticated is revoked first: the default privileges of the public schema give it every command.
REVOKE ALL ON TABLE public.tenant_claude_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_claude_settings TO authenticated;
GRANT ALL ON public.tenant_claude_settings TO service_role;

-- ── tenant_claude_links ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.tenant_claude_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- The org user whose Claude account owns the routine.
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  -- Vault secret names; the URL and token themselves never enter a table.
  fire_url_secret text NOT NULL,
  fire_token_secret text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'disabled')),
  last_fired_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_claude_links_label_chk CHECK (char_length(label) BETWEEN 1 AND 64),
  CONSTRAINT tenant_claude_links_url_secret_chk
    CHECK (fire_url_secret ~ '^claude_fire_url_[a-z0-9_]{1,64}$'),
  CONSTRAINT tenant_claude_links_token_secret_chk
    CHECK (fire_token_secret ~ '^claude_fire_token_[a-z0-9_]{1,64}$')
);

COMMENT ON TABLE public.tenant_claude_links IS
  'A Claude routine (API trigger) per org user for AIOS × Claude. Fire URL and token are Vault secrets named here.';

-- Lets a route's foreign key pin its link to the same org.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_claude_links_tenant_id_uq
  ON public.tenant_claude_links (tenant_id, id);

-- One routine per user per org.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_claude_links_user_uq
  ON public.tenant_claude_links (tenant_id, user_id);

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_tenant_claude_links_updated_at ON public.tenant_claude_links;
CREATE TRIGGER trg_tenant_claude_links_updated_at
  BEFORE UPDATE ON public.tenant_claude_links
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_claude_links ENABLE ROW LEVEL SECURITY;

-- A super admin reads and writes links in an org they belong to or act in.
DROP POLICY IF EXISTS tenant_claude_links_admin ON public.tenant_claude_links;
CREATE POLICY tenant_claude_links_admin
  ON public.tenant_claude_links
  FOR ALL TO authenticated
  USING (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  )
  WITH CHECK (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

REVOKE ALL ON TABLE public.tenant_claude_links FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_claude_links TO authenticated;
GRANT ALL ON public.tenant_claude_links TO service_role;

-- ── tenant_claude_routes ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.tenant_claude_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  link_id uuid,
  -- The word a message starts with to wake this target ("PA", "CTO", "שיווק").
  wake_word text NOT NULL,
  label text NOT NULL,
  -- routine_fire = this path; cli_session = the #1624 path, so both can live side by side.
  delivery text NOT NULL DEFAULT 'routine_fire' CHECK (delivery IN ('routine_fire', 'cli_session')),
  -- The WhatsApp phones that may wake it; empty = WhatsApp never routes here.
  allowed_phones text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_claude_routes_wake_word_chk CHECK (wake_word ~ '^[^\s]{1,32}$'),
  CONSTRAINT tenant_claude_routes_label_chk CHECK (char_length(label) BETWEEN 1 AND 32),
  CONSTRAINT tenant_claude_routes_link_chk CHECK ((delivery = 'routine_fire') = (link_id IS NOT NULL)),
  -- A route reaches only a link of its own org.
  CONSTRAINT tenant_claude_routes_link_fk FOREIGN KEY (tenant_id, link_id)
    REFERENCES public.tenant_claude_links (tenant_id, id) ON DELETE CASCADE
);

COMMENT ON TABLE public.tenant_claude_routes IS
  'Wake words and allowed phones for AIOS × Claude targets. Beside carmen_project_routes (aios#1624), not replacing it; stage 1 routes WhatsApp through it.';

-- One wake word per org, whatever its case.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_claude_routes_wake_word_uq
  ON public.tenant_claude_routes (tenant_id, lower(wake_word));

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_tenant_claude_routes_updated_at ON public.tenant_claude_routes;
CREATE TRIGGER trg_tenant_claude_routes_updated_at
  BEFORE UPDATE ON public.tenant_claude_routes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_claude_routes ENABLE ROW LEVEL SECURITY;

-- A super admin reads and writes routes in an org they belong to or act in.
DROP POLICY IF EXISTS tenant_claude_routes_admin ON public.tenant_claude_routes;
CREATE POLICY tenant_claude_routes_admin
  ON public.tenant_claude_routes
  FOR ALL TO authenticated
  USING (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  )
  WITH CHECK (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

REVOKE ALL ON TABLE public.tenant_claude_routes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_claude_routes TO authenticated;
GRANT ALL ON public.tenant_claude_routes TO service_role;

-- ── claude_fire_log ────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.claude_fire_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  link_id uuid REFERENCES public.tenant_claude_links(id) ON DELETE SET NULL,
  -- Where the fire came from: 'whatsapp', 'app', 'test', ...
  source text NOT NULL,
  text_preview text NOT NULL DEFAULT '',
  net_request_id bigint,
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'ok', 'failed')),
  http_status integer,
  session_id text,
  session_url text,
  error text,
  fired_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  responded_at timestamptz,
  latency_ms integer
);

COMMENT ON TABLE public.claude_fire_log IS
  'One row per AIOS × Claude routine fire, for monitoring, billing and debugging.';

-- Recent fires per org, and the collector's pending scan.
CREATE INDEX IF NOT EXISTS claude_fire_log_tenant_fired_idx
  ON public.claude_fire_log (tenant_id, fired_at DESC);
CREATE INDEX IF NOT EXISTS claude_fire_log_pending_idx
  ON public.claude_fire_log (fired_at) WHERE status = 'sent';

ALTER TABLE public.claude_fire_log ENABLE ROW LEVEL SECURITY;

-- A super admin reads the fires of an org they belong to or act in; only the service role writes.
DROP POLICY IF EXISTS claude_fire_log_select ON public.claude_fire_log;
CREATE POLICY claude_fire_log_select
  ON public.claude_fire_log
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

REVOKE ALL ON TABLE public.claude_fire_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.claude_fire_log TO authenticated;
GRANT ALL ON public.claude_fire_log TO service_role;

-- ── tenant_pa_memory ───────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.tenant_pa_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- A subject, such as 'preferences' or 'decisions'.
  key text NOT NULL,
  content text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_pa_memory_key_chk CHECK (key ~ '^[a-z0-9_./-]{1,128}$'),
  CONSTRAINT tenant_pa_memory_content_chk CHECK (char_length(content) <= 16384)
);

COMMENT ON TABLE public.tenant_pa_memory IS
  'Lasting memory of the AIOS × Claude PA per org; read and written through the connector.';

-- One document per subject per org.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_pa_memory_key_uq
  ON public.tenant_pa_memory (tenant_id, key);

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_tenant_pa_memory_updated_at ON public.tenant_pa_memory;
CREATE TRIGGER trg_tenant_pa_memory_updated_at
  BEFORE UPDATE ON public.tenant_pa_memory
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_pa_memory ENABLE ROW LEVEL SECURITY;

-- A super admin reads and writes the memory of an org they belong to or act in.
DROP POLICY IF EXISTS tenant_pa_memory_admin ON public.tenant_pa_memory;
CREATE POLICY tenant_pa_memory_admin
  ON public.tenant_pa_memory
  FOR ALL TO authenticated
  USING (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  )
  WITH CHECK (
    public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

REVOKE ALL ON TABLE public.tenant_pa_memory FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_pa_memory TO authenticated;
GRANT ALL ON public.tenant_pa_memory TO service_role;

-- ── claude_routine_fire ────────────────────────────────────────────────────────────────────

-- Fires the link's routine with p_text when its org has claude_byo_enabled, and returns the
-- claude_fire_log id. A pending link may fire (its test fire activates it). Raises when the
-- switch is off, the link is disabled or missing, its user left the org, or a Vault secret is
-- missing or not a routine fire URL. The POST is async (pg_net); claude_fire_log_collect() fills the result.
CREATE OR REPLACE FUNCTION public.claude_routine_fire(
  p_link_id uuid,
  p_text text,
  p_source text DEFAULT 'test'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_link public.tenant_claude_links%ROWTYPE;
  v_url text;
  v_token text;
  v_request bigint;
  v_log uuid;
BEGIN
  IF p_text IS NULL OR char_length(p_text) > 65536 THEN
    RAISE EXCEPTION 'claude_routine_fire: text must be 0 to 65536 characters';
  END IF;

  SELECT * INTO v_link FROM public.tenant_claude_links WHERE id = p_link_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claude_routine_fire: link % not found', p_link_id;
  END IF;
  IF v_link.status = 'disabled' THEN
    RAISE EXCEPTION 'claude_routine_fire: link % is disabled', p_link_id;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_users tu
    WHERE tu.tenant_id = v_link.tenant_id AND tu.user_id = v_link.user_id
  ) THEN
    RAISE EXCEPTION 'claude_routine_fire: link % user is not a member of its org', p_link_id;
  END IF;
  IF NOT COALESCE(
    (SELECT s.claude_byo_enabled FROM public.tenant_claude_settings s WHERE s.tenant_id = v_link.tenant_id),
    false
  ) THEN
    RAISE EXCEPTION 'claude_routine_fire: claude_byo_enabled is off for tenant %', v_link.tenant_id;
  END IF;

  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = v_link.fire_url_secret;
  SELECT decrypted_secret INTO v_token FROM vault.decrypted_secrets WHERE name = v_link.fire_token_secret;
  IF v_url IS NULL OR v_token IS NULL THEN
    RAISE EXCEPTION 'claude_routine_fire: Vault secret missing for link %', p_link_id;
  END IF;
  IF v_url !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]+/fire$' THEN
    RAISE EXCEPTION 'claude_routine_fire: Vault URL for link % is not a routine fire URL', p_link_id;
  END IF;

  SELECT net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_token,
      'anthropic-version', '2023-06-01',
      'anthropic-beta', 'experimental-cc-routine-2026-04-01'
    ),
    body := jsonb_build_object('text', p_text),
    timeout_milliseconds := 30000
  ) INTO v_request;

  INSERT INTO public.claude_fire_log (tenant_id, link_id, source, text_preview, net_request_id)
  VALUES (v_link.tenant_id, v_link.id, COALESCE(p_source, 'test'), left(p_text, 200), v_request)
  RETURNING id INTO v_log;

  UPDATE public.tenant_claude_links SET last_fired_at = now() WHERE id = v_link.id;
  RETURN v_log;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_routine_fire(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_routine_fire(uuid, text, text) TO service_role;

-- ── claude_fire_log_collect ────────────────────────────────────────────────────────────────

-- Parses a response body as JSON, or returns NULL when it is not JSON.
CREATE OR REPLACE FUNCTION public.claude_fire_try_jsonb(p_body text)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $fn$
BEGIN
  RETURN p_body::jsonb;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_fire_try_jsonb(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_fire_try_jsonb(text) TO service_role;

-- Copies pg_net's response into each pending fire row (status, session, latency, error), marks
-- a pending link active after a successful fire, and returns how many rows it settled. pg_net keeps responses for a few hours, so a row still
-- pending after an hour is marked failed.
CREATE OR REPLACE FUNCTION public.claude_fire_log_collect()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_settled integer;
  v_expired integer;
BEGIN
  WITH settled AS (
    UPDATE public.claude_fire_log l
    SET
      http_status = r.status_code,
      status = CASE WHEN r.status_code BETWEEN 200 AND 299 THEN 'ok' ELSE 'failed' END,
      session_id = public.claude_fire_try_jsonb(r.content) ->> 'claude_code_session_id',
      session_url = public.claude_fire_try_jsonb(r.content) ->> 'claude_code_session_url',
      error = CASE
        WHEN r.error_msg IS NOT NULL THEN left(r.error_msg, 500)
        WHEN r.status_code NOT BETWEEN 200 AND 299 THEN left(r.content, 500)
      END,
      responded_at = r.created,
      latency_ms = GREATEST(0, (extract(epoch FROM (r.created - l.fired_at)) * 1000)::integer)
    FROM net._http_response r
    WHERE l.status = 'sent'
      AND r.id = l.net_request_id
    RETURNING l.id, l.link_id, l.status
  ),
  activated AS (
    UPDATE public.tenant_claude_links k
    SET status = 'active'
    FROM settled s
    WHERE s.status = 'ok' AND k.id = s.link_id AND k.status = 'pending'
    RETURNING k.id
  )
  SELECT count(*) INTO v_settled FROM settled;

  UPDATE public.claude_fire_log
  SET status = 'failed', error = 'no pg_net response within an hour'
  WHERE status = 'sent' AND fired_at < now() - interval '1 hour';
  GET DIAGNOSTICS v_expired = ROW_COUNT;

  RETURN v_settled + v_expired;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_fire_log_collect() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_fire_log_collect() TO service_role;
