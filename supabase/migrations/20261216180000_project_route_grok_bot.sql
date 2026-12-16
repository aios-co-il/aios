-- Per-project and owner Grok Bot routine webhooks for private WhatsApp project routing.
-- Secrets live in Vault (secret_id); URLs and auth mode are editable by the route owner.
-- Triggers: trg_carmen_project_routes_drop_grok_secret, trg_carmen_user_choices_drop_grok_secret.
-- No existing row changes behavior until the owner configures a destination. Safe to re-run.

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS grok_webhook_url text,
  ADD COLUMN IF NOT EXISTS grok_webhook_secret_id uuid,
  ADD COLUMN IF NOT EXISTS grok_webhook_auth text,
  ADD COLUMN IF NOT EXISTS grok_webhook_signature_header text,
  ADD COLUMN IF NOT EXISTS grok_webhook_secret_last4 text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'carmen_project_routes_grok_webhook_url_chk'
  ) THEN
    ALTER TABLE public.carmen_project_routes
      ADD CONSTRAINT carmen_project_routes_grok_webhook_url_chk
      CHECK (
        grok_webhook_url IS NULL
        OR (
          grok_webhook_url ~ '^https://'
          AND length(grok_webhook_url) BETWEEN 12 AND 2048
        )
      );
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'carmen_project_routes_grok_webhook_auth_chk'
  ) THEN
    ALTER TABLE public.carmen_project_routes
      ADD CONSTRAINT carmen_project_routes_grok_webhook_auth_chk
      CHECK (grok_webhook_auth IS NULL OR grok_webhook_auth IN ('bearer', 'hmac'));
  END IF;
END $$;

COMMENT ON COLUMN public.carmen_project_routes.grok_webhook_url IS
  'Grok Bot routine webhook URL (https, typically api2.cursor.sh/automations/webhook/…). When set with a Vault secret and engine=grok, private trigger words POST here instead of Claude.';
COMMENT ON COLUMN public.carmen_project_routes.grok_webhook_secret_id IS
  'Vault secret for Bearer or HMAC signing; never exposed to browsers.';
COMMENT ON COLUMN public.carmen_project_routes.grok_webhook_auth IS
  'bearer: Authorization Bearer; hmac: GitHub-style X-Hub-Signature-256 sha256= on the raw body.';
COMMENT ON COLUMN public.carmen_project_routes.grok_webhook_signature_header IS
  'Header name for hmac mode; default X-Hub-Signature-256 when null.';

ALTER TABLE public.carmen_user_choices
  ADD COLUMN IF NOT EXISTS whatsapp_project_engine text,
  ADD COLUMN IF NOT EXISTS grok_webhook_url text,
  ADD COLUMN IF NOT EXISTS grok_webhook_secret_id uuid,
  ADD COLUMN IF NOT EXISTS grok_webhook_auth text,
  ADD COLUMN IF NOT EXISTS grok_webhook_signature_header text,
  ADD COLUMN IF NOT EXISTS grok_webhook_secret_last4 text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'carmen_user_choices_whatsapp_project_engine_chk'
  ) THEN
    ALTER TABLE public.carmen_user_choices
      ADD CONSTRAINT carmen_user_choices_whatsapp_project_engine_chk
      CHECK (whatsapp_project_engine IS NULL OR whatsapp_project_engine IN ('claude', 'grok'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'carmen_user_choices_grok_webhook_url_chk'
  ) THEN
    ALTER TABLE public.carmen_user_choices
      ADD CONSTRAINT carmen_user_choices_grok_webhook_url_chk
      CHECK (
        grok_webhook_url IS NULL
        OR (
          grok_webhook_url ~ '^https://'
          AND length(grok_webhook_url) BETWEEN 12 AND 2048
        )
      );
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'carmen_user_choices_grok_webhook_auth_chk'
  ) THEN
    ALTER TABLE public.carmen_user_choices
      ADD CONSTRAINT carmen_user_choices_grok_webhook_auth_chk
      CHECK (grok_webhook_auth IS NULL OR grok_webhook_auth IN ('bearer', 'hmac'));
  END IF;
END $$;

COMMENT ON COLUMN public.carmen_user_choices.whatsapp_project_engine IS
  'Owner default for private WhatsApp project words: claude (projects) or grok (Grok Bot webhook). Mirrored to carmen_project_routes.engine in the app.';
COMMENT ON COLUMN public.carmen_user_choices.grok_webhook_url IS
  'Owner default Grok Bot webhook for גרוק/grok prefix on WhatsApp; same Vault pattern as project routes.';

-- Browsers may not read or write grok_webhook_secret_id (Vault only); re-grant like
-- 20261206190000 / 20261125173000 with explicit column SELECT (see 20261126143000).
REVOKE ALL ON TABLE public.carmen_project_routes FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id, tenant_id, owner_user_id, trigger_word, aliases, label, description,
  cloud_session_id, claude_project_id, allowed_phones, allowed_groups, active,
  created_at, updated_at, emoji, is_default, purpose, session_failed_at, engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header,
  grok_webhook_secret_last4
) ON public.carmen_project_routes TO authenticated;
GRANT INSERT (
  id, tenant_id, owner_user_id, trigger_word, aliases, label, description,
  cloud_session_id, claude_project_id, allowed_phones, allowed_groups, active,
  created_at, updated_at, emoji, is_default, purpose, session_failed_at, engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header,
  grok_webhook_secret_last4
) ON public.carmen_project_routes TO authenticated;
GRANT UPDATE (
  tenant_id, owner_user_id, trigger_word, aliases, label, description,
  cloud_session_id, claude_project_id, allowed_phones, allowed_groups, active,
  created_at, updated_at, emoji, is_default, purpose, session_failed_at, engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header,
  grok_webhook_secret_last4
) ON public.carmen_project_routes TO authenticated;
GRANT DELETE ON TABLE public.carmen_project_routes TO authenticated;
GRANT ALL ON TABLE public.carmen_project_routes TO service_role;

REVOKE ALL ON TABLE public.carmen_user_choices FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  tenant_id, user_id, brain_slug, voice, updated_at, whatsapp_project_engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header,
  grok_webhook_secret_last4
) ON public.carmen_user_choices TO authenticated;
GRANT INSERT (
  tenant_id, user_id, brain_slug, voice, updated_at, whatsapp_project_engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header,
  grok_webhook_secret_last4
) ON public.carmen_user_choices TO authenticated;
GRANT UPDATE (
  tenant_id, user_id, brain_slug, voice, updated_at, whatsapp_project_engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header,
  grok_webhook_secret_last4
) ON public.carmen_user_choices TO authenticated;
GRANT ALL ON TABLE public.carmen_user_choices TO service_role;

-- Vault helpers for project routes (service role only).

CREATE OR REPLACE FUNCTION public.carmen_project_route_grok_secret_set(
  p_route_id uuid,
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

  SELECT grok_webhook_secret_id INTO v_secret_id
  FROM public.carmen_project_routes
  WHERE id = p_route_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'project route % not found', p_route_id;
  END IF;

  IF v_secret_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM vault.secrets WHERE id = v_secret_id) THEN
    PERFORM vault.update_secret(v_secret_id, btrim(p_secret));
  ELSE
    v_secret_id := vault.create_secret(
      btrim(p_secret),
      'carmen_project_route_grok_' || p_route_id::text || '_' || extract(epoch FROM clock_timestamp())::bigint::text,
      'Grok Bot webhook secret for a carmen_project_routes row'
    );
  END IF;

  UPDATE public.carmen_project_routes
  SET grok_webhook_secret_id = v_secret_id,
      grok_webhook_secret_last4 = right(btrim(p_secret), 4)
  WHERE id = p_route_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.carmen_project_route_grok_secret_get(p_route_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
  SELECT ds.decrypted_secret
  FROM public.carmen_project_routes r
  JOIN vault.decrypted_secrets ds ON ds.id = r.grok_webhook_secret_id
  WHERE r.id = p_route_id;
$$;

CREATE OR REPLACE FUNCTION public.carmen_project_route_grok_secret_delete(p_route_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
DECLARE
  v_secret_id uuid;
BEGIN
  SELECT grok_webhook_secret_id INTO v_secret_id
  FROM public.carmen_project_routes
  WHERE id = p_route_id
  FOR UPDATE;

  UPDATE public.carmen_project_routes
  SET grok_webhook_secret_id = NULL,
      grok_webhook_secret_last4 = NULL
  WHERE id = p_route_id;

  IF v_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = v_secret_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.carmen_project_routes_drop_grok_secret()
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

DROP TRIGGER IF EXISTS trg_carmen_project_routes_drop_grok_secret ON public.carmen_project_routes;
CREATE TRIGGER trg_carmen_project_routes_drop_grok_secret
  AFTER DELETE ON public.carmen_project_routes
  FOR EACH ROW EXECUTE FUNCTION public.carmen_project_routes_drop_grok_secret();

-- Vault helpers for owner default on carmen_user_choices.

CREATE OR REPLACE FUNCTION public.carmen_user_choices_grok_secret_set(
  p_tenant_id uuid,
  p_user_id uuid,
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

  SELECT grok_webhook_secret_id INTO v_secret_id
  FROM public.carmen_user_choices
  WHERE tenant_id = p_tenant_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'carmen_user_choices row not found for tenant % user %', p_tenant_id, p_user_id;
  END IF;

  IF v_secret_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM vault.secrets WHERE id = v_secret_id) THEN
    PERFORM vault.update_secret(v_secret_id, btrim(p_secret));
  ELSE
    v_secret_id := vault.create_secret(
      btrim(p_secret),
      'carmen_user_choices_grok_' || p_tenant_id::text || '_' || p_user_id::text || '_' || extract(epoch FROM clock_timestamp())::bigint::text,
      'Owner default Grok Bot webhook secret (carmen_user_choices)'
    );
  END IF;

  UPDATE public.carmen_user_choices
  SET grok_webhook_secret_id = v_secret_id,
      grok_webhook_secret_last4 = right(btrim(p_secret), 4)
  WHERE tenant_id = p_tenant_id AND user_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.carmen_user_choices_grok_secret_get(
  p_tenant_id uuid,
  p_user_id uuid
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
  SELECT ds.decrypted_secret
  FROM public.carmen_user_choices c
  JOIN vault.decrypted_secrets ds ON ds.id = c.grok_webhook_secret_id
  WHERE c.tenant_id = p_tenant_id AND c.user_id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.carmen_user_choices_grok_secret_delete(
  p_tenant_id uuid,
  p_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
DECLARE
  v_secret_id uuid;
BEGIN
  SELECT grok_webhook_secret_id INTO v_secret_id
  FROM public.carmen_user_choices
  WHERE tenant_id = p_tenant_id AND user_id = p_user_id
  FOR UPDATE;

  UPDATE public.carmen_user_choices
  SET grok_webhook_secret_id = NULL,
      grok_webhook_secret_last4 = NULL
  WHERE tenant_id = p_tenant_id AND user_id = p_user_id;

  IF v_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = v_secret_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.carmen_user_choices_drop_grok_secret()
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

DROP TRIGGER IF EXISTS trg_carmen_user_choices_drop_grok_secret ON public.carmen_user_choices;
CREATE TRIGGER trg_carmen_user_choices_drop_grok_secret
  AFTER DELETE ON public.carmen_user_choices
  FOR EACH ROW EXECUTE FUNCTION public.carmen_user_choices_drop_grok_secret();

REVOKE ALL ON FUNCTION public.carmen_project_route_grok_secret_set(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_project_route_grok_secret_get(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_project_route_grok_secret_delete(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_project_routes_drop_grok_secret() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_user_choices_grok_secret_set(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_user_choices_grok_secret_get(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_user_choices_grok_secret_delete(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_user_choices_drop_grok_secret() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.carmen_project_route_grok_secret_set(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.carmen_project_route_grok_secret_get(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.carmen_project_route_grok_secret_delete(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.carmen_user_choices_grok_secret_set(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.carmen_user_choices_grok_secret_get(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.carmen_user_choices_grok_secret_delete(uuid, uuid) TO service_role;