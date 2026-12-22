-- Lead guard bypass: trust only Postgres session role, never JWT claim spoofing.

CREATE OR REPLACE FUNCTION public.aios_db_session_may_bypass_lead_guards()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT
    current_setting('role', true) = 'service_role'
    OR (
      session_user IN ('postgres', 'supabase_admin')
      AND COALESCE(NULLIF(current_setting('role', true), ''), 'none') IN ('none', 'postgres', 'supabase_admin')
    );
$$;

REVOKE ALL ON FUNCTION public.aios_db_session_may_bypass_lead_guards() FROM PUBLIC, anon, authenticated, service_role;