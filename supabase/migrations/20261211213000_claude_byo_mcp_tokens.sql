-- AIOS × Claude, stage 1: the per-client connector. A client's Claude routine reaches that
-- client's AIOS data through the claude-byo-mcp edge function with a token that is tied to
-- one org and one user. The org and user always come from the token, never from the request.
--
-- tenant_claude_mcp_tokens: one row per issued token. Only the SHA-256 hash is stored; the
--   plaintext is returned once by claude_mcp_token_issue and never again.
-- claude_mcp_token_issue(link, label, scope): service role. Needs an existing link; returns the
--   plaintext token once. scope 'read' (default) gives the read-only tools; 'write' gives the
--   user's full direct tool pool, where run-ai-agent applies their role and queues sensitive
--   tools in the org's approval queue.
-- claude_mcp_token_resolve(hash): service role. Returns org, user, link and scope only when the org's
--   claude_byo_enabled switch is on, the link is not disabled, the token is not revoked and
--   the user is still a member of the org; stamps last_used_at.
-- claude_mcp_token_revoke(id): service role.
--
-- Triggers fired: none. No existing row or table changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.tenant_claude_mcp_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  link_id uuid NOT NULL,
  label text NOT NULL,
  scope text NOT NULL DEFAULT 'read',
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT tenant_claude_mcp_tokens_label_chk CHECK (char_length(label) BETWEEN 1 AND 64),
  CONSTRAINT tenant_claude_mcp_tokens_scope_chk CHECK (scope IN ('read', 'write')),
  CONSTRAINT tenant_claude_mcp_tokens_hash_chk CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT tenant_claude_mcp_tokens_link_fk
    FOREIGN KEY (tenant_id, link_id) REFERENCES public.tenant_claude_links (tenant_id, id) ON DELETE CASCADE
);

COMMENT ON TABLE public.tenant_claude_mcp_tokens IS
  'Connector tokens for AIOS × Claude (hash only). Each ties one client Claude routine to one org and user.';

CREATE INDEX IF NOT EXISTS tenant_claude_mcp_tokens_link_idx
  ON public.tenant_claude_mcp_tokens (tenant_id, link_id);

-- Service role only: no policy for anon or authenticated, so RLS denies them everything.
ALTER TABLE public.tenant_claude_mcp_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_claude_mcp_tokens FROM PUBLIC, anon, authenticated;

-- Issues a token for one link (org + user) with the given scope; returns the plaintext once.
CREATE OR REPLACE FUNCTION public.claude_mcp_token_issue(p_link_id uuid, p_label text, p_scope text DEFAULT 'read')
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_link public.tenant_claude_links%ROWTYPE;
  v_token text;
BEGIN
  SELECT * INTO v_link FROM public.tenant_claude_links WHERE id = p_link_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claude link not found';
  END IF;
  v_token := 'aiosc_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO public.tenant_claude_mcp_tokens (tenant_id, user_id, link_id, label, scope, token_hash)
  VALUES (v_link.tenant_id, v_link.user_id, v_link.id, p_label, p_scope,
          encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));
  RETURN v_token;
END;
$fn$;

-- Resolves a token hash to its org, user, link and scope while the token is still valid.
CREATE OR REPLACE FUNCTION public.claude_mcp_token_resolve(p_token_hash text)
RETURNS TABLE (tenant_id uuid, user_id uuid, link_id uuid, scope text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_row public.tenant_claude_mcp_tokens%ROWTYPE;
BEGIN
  SELECT t.* INTO v_row
  FROM public.tenant_claude_mcp_tokens t
  JOIN public.tenant_claude_links l ON l.id = t.link_id AND l.tenant_id = t.tenant_id
  JOIN public.tenant_claude_settings s ON s.tenant_id = t.tenant_id
  WHERE t.token_hash = p_token_hash
    AND t.revoked_at IS NULL
    AND l.status <> 'disabled'
    AND s.claude_byo_enabled
    AND EXISTS (
      SELECT 1 FROM public.tenant_users tu
      WHERE tu.tenant_id = t.tenant_id AND tu.user_id = t.user_id
    );
  IF NOT FOUND THEN
    RETURN;
  END IF;
  UPDATE public.tenant_claude_mcp_tokens SET last_used_at = now() WHERE id = v_row.id;
  RETURN QUERY SELECT v_row.tenant_id, v_row.user_id, v_row.link_id, v_row.scope;
END;
$fn$;

-- Revokes one token; true when it was still active.
CREATE OR REPLACE FUNCTION public.claude_mcp_token_revoke(p_token_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  UPDATE public.tenant_claude_mcp_tokens SET revoked_at = now()
  WHERE id = p_token_id AND revoked_at IS NULL;
  RETURN FOUND;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_mcp_token_issue(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claude_mcp_token_resolve(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claude_mcp_token_revoke(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_mcp_token_issue(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claude_mcp_token_resolve(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claude_mcp_token_revoke(uuid) TO service_role;
