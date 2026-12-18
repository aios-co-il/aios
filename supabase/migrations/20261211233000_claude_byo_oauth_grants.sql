-- AIOS × Claude: sign-in with OAuth for the personal connector (claude-byo-mcp). A user connects
-- their own Claude through AIOS's OAuth 2.1 server; on the consent page (/oauth/consent) they
-- pick one of their orgs and a scope, and that choice is kept here for the OAuth client (one
-- client per Claude connection). The MCP function maps the token's user + client_id to the org
-- and scope through claude_oauth_grant_resolve; the org never comes from the request.
--
-- tenant_claude_oauth_grants: one active row per user and OAuth client.
-- claude_oauth_consent_tenants(): authenticated. The caller's orgs where the switch is on.
-- claude_oauth_grant_record(tenant, client, scope): authenticated. Needs membership and the
--   switch; revokes the caller's earlier grants for that client and records the new one.
-- claude_oauth_grant_resolve(user, client): service role. Org and scope while the grant is
--   active, the switch is on and the user is still a member; stamps last_used_at.
-- claude_oauth_grant_revoke(id): authenticated, own grants only.
--
-- Triggers fired: none. No existing row or table changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.tenant_claude_oauth_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid NOT NULL,
  scope text NOT NULL DEFAULT 'read',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT tenant_claude_oauth_grants_scope_chk CHECK (scope IN ('read', 'write'))
);

COMMENT ON TABLE public.tenant_claude_oauth_grants IS
  'Which org and scope a user gave one OAuth client (their Claude connection) on the AIOS consent page.';

-- One active grant per org, user and client; claude_oauth_grant_record keeps one per user and client.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_claude_oauth_grants_active_uq
  ON public.tenant_claude_oauth_grants (tenant_id, user_id, client_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS tenant_claude_oauth_grants_lookup_idx
  ON public.tenant_claude_oauth_grants (user_id, client_id)
  WHERE revoked_at IS NULL;

ALTER TABLE public.tenant_claude_oauth_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_claude_oauth_grants FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.tenant_claude_oauth_grants TO authenticated;

-- A user reads only their own grants, in orgs they still belong to.
DROP POLICY IF EXISTS tenant_claude_oauth_grants_select ON public.tenant_claude_oauth_grants;
CREATE POLICY tenant_claude_oauth_grants_select
  ON public.tenant_claude_oauth_grants
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND public.user_is_tenant_member(tenant_id));

-- Lists the caller's orgs where AIOS × Claude is switched on, for the consent page.
CREATE OR REPLACE FUNCTION public.claude_oauth_consent_tenants()
RETURNS TABLE (tenant_id uuid, tenant_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT t.id, t.name
  FROM public.tenant_users tu
  JOIN public.tenants t ON t.id = tu.tenant_id
  JOIN public.tenant_claude_settings s ON s.tenant_id = tu.tenant_id AND s.claude_byo_enabled
  WHERE tu.user_id = (SELECT auth.uid())
  ORDER BY t.name;
$fn$;

-- Records the caller's choice of org and scope for one OAuth client, replacing earlier ones.
CREATE OR REPLACE FUNCTION public.claude_oauth_grant_record(p_tenant_id uuid, p_client_id uuid, p_scope text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_user uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_users tu
    WHERE tu.tenant_id = p_tenant_id AND tu.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'not a member of this org';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_claude_settings s
    WHERE s.tenant_id = p_tenant_id AND s.claude_byo_enabled
  ) THEN
    RAISE EXCEPTION 'AIOS × Claude is off for this org';
  END IF;
  UPDATE public.tenant_claude_oauth_grants SET revoked_at = now()
  WHERE user_id = v_user AND client_id = p_client_id AND revoked_at IS NULL;
  INSERT INTO public.tenant_claude_oauth_grants (tenant_id, user_id, client_id, scope)
  VALUES (p_tenant_id, v_user, p_client_id, p_scope)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$fn$;

-- Resolves a token's user and OAuth client to the org and scope while the grant still holds.
CREATE OR REPLACE FUNCTION public.claude_oauth_grant_resolve(p_user_id uuid, p_client_id uuid)
RETURNS TABLE (tenant_id uuid, user_id uuid, scope text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_row public.tenant_claude_oauth_grants%ROWTYPE;
BEGIN
  SELECT g.* INTO v_row
  FROM public.tenant_claude_oauth_grants g
  JOIN public.tenant_claude_settings s ON s.tenant_id = g.tenant_id
  WHERE g.user_id = p_user_id
    AND g.client_id = p_client_id
    AND g.revoked_at IS NULL
    AND s.claude_byo_enabled
    AND EXISTS (
      SELECT 1 FROM public.tenant_users tu
      WHERE tu.tenant_id = g.tenant_id AND tu.user_id = g.user_id
    )
  ORDER BY g.created_at DESC
  LIMIT 1;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  UPDATE public.tenant_claude_oauth_grants SET last_used_at = now() WHERE id = v_row.id;
  RETURN QUERY SELECT v_row.tenant_id, v_row.user_id, v_row.scope;
END;
$fn$;

-- Revokes one of the caller's own grants; true when it was still active.
CREATE OR REPLACE FUNCTION public.claude_oauth_grant_revoke(p_grant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  UPDATE public.tenant_claude_oauth_grants SET revoked_at = now()
  WHERE id = p_grant_id AND user_id = (SELECT auth.uid()) AND revoked_at IS NULL;
  RETURN FOUND;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_oauth_consent_tenants() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claude_oauth_grant_record(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claude_oauth_grant_resolve(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claude_oauth_grant_revoke(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_oauth_consent_tenants() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claude_oauth_grant_record(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claude_oauth_grant_revoke(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claude_oauth_grant_resolve(uuid, uuid) TO service_role;
