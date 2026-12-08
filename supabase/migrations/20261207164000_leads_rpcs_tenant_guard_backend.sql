-- Backend callers (cron, triggers, SQL tests) connect directly, without an API
-- JWT, and must keep reading every tenant. API requests always arrive through
-- the authenticator role with a role claim, so they still need membership.
CREATE OR REPLACE FUNCTION public.require_tenant_reader(p_tenant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.role() = 'service_role'
    OR (coalesce(auth.role(), '') = '' AND session_user <> 'authenticator')
    OR public.caller_can_read_tenant(p_tenant_id) THEN
    RETURN true;
  END IF;
  RAISE EXCEPTION 'not allowed to read tenant %', p_tenant_id USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.require_tenant_reader(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.require_tenant_reader(uuid) TO authenticated, service_role;
