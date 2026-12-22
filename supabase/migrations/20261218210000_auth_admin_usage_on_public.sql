-- The Auth service role must be able to resolve public functions (the access-token hook
-- claude_oauth_access_token_hook runs as supabase_auth_admin). Production lost this USAGE on
-- 2026-12-18 and every refresh-token request returned 500 (42501). Applied by hand on Production
-- 2026-12-18 20:20Z; this file keeps it from regressing. Idempotent.
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
