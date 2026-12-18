-- Fix privileged bypass helper: SECURITY DEFINER triggers run as postgres, so
-- current_user must not gate the session bypass GUCs.

CREATE OR REPLACE FUNCTION public.aios_db_session_may_bypass_lead_guards()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN coalesce(auth.jwt() ->> 'role', auth.role(), '') = 'service_role' THEN true
    WHEN coalesce(auth.jwt() ->> 'role', auth.role(), '') <> '' THEN false
    WHEN session_user::text IN ('postgres', 'supabase_admin')
      AND coalesce(nullif(current_setting('role', true), ''), 'none')
        IN ('none', 'postgres', 'supabase_admin') THEN true
    ELSE false
  END;
$$;

REVOKE ALL ON FUNCTION public.aios_db_session_may_bypass_lead_guards() FROM PUBLIC, anon, authenticated;