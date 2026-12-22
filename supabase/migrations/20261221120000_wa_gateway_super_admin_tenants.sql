-- The WhatsApp gateway shows a super admin the lines of every organization, with an
-- organization filter. Whether the caller is a super admin is decided here, from AIOS roles,
-- never from anything the gateway's browser sends. Anyone else gets no rows, and the gateway
-- keeps them on their session's organization.
CREATE OR REPLACE FUNCTION public.wa_gateway_super_admin_tenants(_auth_user_id uuid)
RETURNS TABLE (tenant_id uuid, tenant_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT t.id, t.name
  FROM public.tenants t
  WHERE _auth_user_id IS NOT NULL
    AND public.is_super_admin(_auth_user_id)
  ORDER BY t.name;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_super_admin_tenants(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_super_admin_tenants(uuid) TO service_role;
