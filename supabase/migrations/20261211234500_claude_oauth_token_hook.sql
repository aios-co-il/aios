-- AIOS × Claude: a Claude sign-in token reaches only the Claude connector.
--
-- Supabase Auth issues an OAuth client (a user's own Claude) an ordinary user JWT, which the
-- REST API, Storage and Realtime would accept as that user. This custom access token hook
-- changes only tokens that carry client_id (issued through the OAuth server, including their
-- refreshes): their role becomes claude_oauth_no_db, a role that does not exist, so PostgREST,
-- Storage and Realtime refuse them, and claude-byo-mcp accepts an OAuth token only with that
-- role. Every other token (app sessions, anon, service role) comes back unchanged.
--
-- Auth calls the hook as supabase_auth_admin; no other role may execute it.
-- Rollback: disable [auth.hook.custom_access_token] in supabase/config.toml, then
--   DROP FUNCTION public.claude_oauth_access_token_hook(jsonb);
CREATE OR REPLACE FUNCTION public.claude_oauth_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF coalesce(event #>> '{claims,client_id}', '') = '' THEN
    RETURN event;
  END IF;
  RETURN jsonb_set(event, '{claims,role}', to_jsonb('claude_oauth_no_db'::text));
END;
$$;

REVOKE ALL ON FUNCTION public.claude_oauth_access_token_hook(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_oauth_access_token_hook(jsonb) TO supabase_auth_admin;
