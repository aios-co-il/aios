-- Security hardening for Grok Bot webhooks (QA follow-up to 20261216180000).
-- Requires David approval before merge to develop / Production.
-- S1: column grants on carmen_user_choices; Vault RPC row ownership.
-- S2: api2.cursor.sh in DB CHECK; last4 not client-writable.
-- N1: orphan Vault cleanup on UPDATE of grok_webhook_secret_id.

CREATE OR REPLACE FUNCTION public.carmen_grok_webhook_url_allowed(p_url text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT p_url IS NULL
    OR (
      length(p_url) BETWEEN 12 AND 2048
      AND p_url ~* '^https://([a-z0-9-]+\.)*api2\.cursor\.sh/'
    );
$$;

ALTER TABLE public.carmen_project_routes
  DROP CONSTRAINT IF EXISTS carmen_project_routes_grok_webhook_url_chk;
ALTER TABLE public.carmen_project_routes
  ADD CONSTRAINT carmen_project_routes_grok_webhook_url_chk
  CHECK (public.carmen_grok_webhook_url_allowed(grok_webhook_url));

ALTER TABLE public.carmen_user_choices
  DROP CONSTRAINT IF EXISTS carmen_user_choices_grok_webhook_url_chk;
ALTER TABLE public.carmen_user_choices
  ADD CONSTRAINT carmen_user_choices_grok_webhook_url_chk
  CHECK (public.carmen_grok_webhook_url_allowed(grok_webhook_url));

-- Re-grant carmen_project_routes: authenticated cannot write Vault id or last4.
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
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header
) ON public.carmen_project_routes TO authenticated;
GRANT UPDATE (
  tenant_id, owner_user_id, trigger_word, aliases, label, description,
  cloud_session_id, claude_project_id, allowed_phones, allowed_groups, active,
  created_at, updated_at, emoji, is_default, purpose, session_failed_at, engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header
) ON public.carmen_project_routes TO authenticated;
GRANT DELETE ON TABLE public.carmen_project_routes TO authenticated;
GRANT ALL ON TABLE public.carmen_project_routes TO service_role;

-- S1: carmen_user_choices — per-column grants (table-wide SELECT broke column revoke).
REVOKE ALL ON TABLE public.carmen_user_choices FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  tenant_id, user_id, brain_slug, voice, updated_at, whatsapp_project_engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header,
  grok_webhook_secret_last4
) ON public.carmen_user_choices TO authenticated;
GRANT INSERT (
  tenant_id, user_id, brain_slug, voice, updated_at, whatsapp_project_engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header
) ON public.carmen_user_choices TO authenticated;
GRANT UPDATE (
  tenant_id, brain_slug, voice, updated_at, whatsapp_project_engine,
  grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header
) ON public.carmen_user_choices TO authenticated;
GRANT ALL ON TABLE public.carmen_user_choices TO service_role;

CREATE OR REPLACE FUNCTION public.carmen_project_route_grok_vault_owned(
  p_secret_id uuid,
  p_route_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public, vault
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM vault.secrets s
    WHERE s.id = p_secret_id
      AND s.name LIKE 'carmen_project_route_grok_' || p_route_id::text || '_%'
  );
$$;

CREATE OR REPLACE FUNCTION public.carmen_user_choices_grok_vault_owned(
  p_secret_id uuid,
  p_tenant_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public, vault
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM vault.secrets s
    WHERE s.id = p_secret_id
      AND s.name LIKE
        'carmen_user_choices_grok_' || p_tenant_id::text || '_' || p_user_id::text || '_%'
  );
$$;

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
     AND public.carmen_project_route_grok_vault_owned(v_secret_id, p_route_id)
     AND EXISTS (SELECT 1 FROM vault.secrets WHERE id = v_secret_id) THEN
    PERFORM vault.update_secret(v_secret_id, btrim(p_secret));
  ELSE
    IF v_secret_id IS NOT NULL
       AND NOT public.carmen_project_route_grok_vault_owned(v_secret_id, p_route_id) THEN
      RAISE EXCEPTION 'stored secret id does not belong to route %', p_route_id;
    END IF;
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
  WHERE r.id = p_route_id
    AND public.carmen_project_route_grok_vault_owned(r.grok_webhook_secret_id, p_route_id);
$$;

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
     AND public.carmen_user_choices_grok_vault_owned(v_secret_id, p_tenant_id, p_user_id)
     AND EXISTS (SELECT 1 FROM vault.secrets WHERE id = v_secret_id) THEN
    PERFORM vault.update_secret(v_secret_id, btrim(p_secret));
  ELSE
    IF v_secret_id IS NOT NULL
       AND NOT public.carmen_user_choices_grok_vault_owned(v_secret_id, p_tenant_id, p_user_id) THEN
      RAISE EXCEPTION 'stored secret id does not belong to this user row';
    END IF;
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
  WHERE c.tenant_id = p_tenant_id
    AND c.user_id = p_user_id
    AND public.carmen_user_choices_grok_vault_owned(
      c.grok_webhook_secret_id, c.tenant_id, c.user_id
    );
$$;

CREATE OR REPLACE FUNCTION public.carmen_project_routes_grok_secret_orphan_cleanup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.grok_webhook_secret_id IS DISTINCT FROM NEW.grok_webhook_secret_id
     AND OLD.grok_webhook_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = OLD.grok_webhook_secret_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.carmen_user_choices_grok_secret_orphan_cleanup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.grok_webhook_secret_id IS DISTINCT FROM NEW.grok_webhook_secret_id
     AND OLD.grok_webhook_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = OLD.grok_webhook_secret_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_carmen_project_routes_grok_secret_orphan ON public.carmen_project_routes;
CREATE TRIGGER trg_carmen_project_routes_grok_secret_orphan
  AFTER UPDATE OF grok_webhook_secret_id ON public.carmen_project_routes
  FOR EACH ROW EXECUTE FUNCTION public.carmen_project_routes_grok_secret_orphan_cleanup();

DROP TRIGGER IF EXISTS trg_carmen_user_choices_grok_secret_orphan ON public.carmen_user_choices;
CREATE TRIGGER trg_carmen_user_choices_grok_secret_orphan
  AFTER UPDATE OF grok_webhook_secret_id ON public.carmen_user_choices
  FOR EACH ROW EXECUTE FUNCTION public.carmen_user_choices_grok_secret_orphan_cleanup();

-- CHECK constraints invoke this as the inserting role; authenticated must execute.
GRANT EXECUTE ON FUNCTION public.carmen_grok_webhook_url_allowed(text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.carmen_project_route_grok_vault_owned(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_user_choices_grok_vault_owned(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_project_routes_grok_secret_orphan_cleanup() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_user_choices_grok_secret_orphan_cleanup() FROM PUBLIC, anon, authenticated;