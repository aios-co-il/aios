-- Fix parameter shadowing in wa_gateway_client_belongs_to_tenant: unqualified
-- tenant_id compared itself, so any existing client matched any tenant.

CREATE OR REPLACE FUNCTION public.wa_gateway_client_belongs_to_tenant(
  client_id uuid,
  tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN wa_gateway_client_belongs_to_tenant.client_id IS NULL
      OR wa_gateway_client_belongs_to_tenant.tenant_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.clients c
      WHERE c.id = wa_gateway_client_belongs_to_tenant.client_id
        AND c.tenant_id = wa_gateway_client_belongs_to_tenant.tenant_id
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_client_belongs_to_tenant(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_client_belongs_to_tenant(uuid, uuid) TO service_role;