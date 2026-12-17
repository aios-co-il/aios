-- WA Gateway tenant handoff (AIOS side of aios-co-il/wa-gateway PR #14).
-- Service-role RPCs for the gateway server; not exposed to anon/authenticated.

-- Default tenant for an auth user when JWT app_metadata.tenant_id is missing.
CREATE OR REPLACE FUNCTION public.get_wa_gateway_tenant_for_auth_user(auth_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.get_user_tenant_id(auth_user_id);
$$;

REVOKE ALL ON FUNCTION public.get_wa_gateway_tenant_for_auth_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_wa_gateway_tenant_for_auth_user(uuid) TO service_role;

-- Whether a CRM client row belongs to the given tenant (gateway instance scoping).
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
  SELECT EXISTS (
    SELECT 1
    FROM public.clients c
    WHERE c.id = client_id
      AND c.tenant_id = tenant_id
  );
$$;

REVOKE ALL ON FUNCTION public.wa_gateway_client_belongs_to_tenant(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wa_gateway_client_belongs_to_tenant(uuid, uuid) TO service_role;