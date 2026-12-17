-- QA follow-up for #2393 (20261217151000): restore TO authenticated on recreated
-- policies, bind client agency_id to tenant on INSERT, and hide integration
-- secret columns from ordinary members.

-- True when agency_id is null or the agency belongs to tenant_id (or shared access).
CREATE OR REPLACE FUNCTION public.client_agency_in_tenant(
  p_agency_id uuid,
  p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_agency_id IS NULL
    OR EXISTS (
      SELECT 1
      FROM public.agencies a
      WHERE a.id = p_agency_id
        AND (
          a.tenant_id = p_tenant_id
          OR EXISTS (
            SELECT 1
            FROM public.agency_tenant_access ata
            WHERE ata.agency_id = a.id
              AND ata.accessing_tenant_id = p_tenant_id
          )
        )
    );
$$;

REVOKE ALL ON FUNCTION public.client_agency_in_tenant(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_agency_in_tenant(uuid, uuid) TO authenticated, service_role;

-- Owners insert agencies only when their owner role is for the new row's tenant.
DROP POLICY IF EXISTS "Owners can insert agencies" ON public.agencies;
CREATE POLICY "Owners can insert agencies"
  ON public.agencies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = agencies.tenant_id
        AND ur.role = 'owner'::public.app_role
    )
  );

-- Owners update agencies in a tenant where they hold the owner role (USING and WITH CHECK).
DROP POLICY IF EXISTS "Owners can update agencies" ON public.agencies;
CREATE POLICY "Owners can update agencies"
  ON public.agencies
  FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = agencies.tenant_id
        AND ur.role = 'owner'::public.app_role
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = agencies.tenant_id
        AND ur.role = 'owner'::public.app_role
    )
  );

-- Staff create clients when user_roles.tenant_id matches and agency_id belongs to the tenant.
DROP POLICY IF EXISTS "Users can create clients in their tenants" ON public.clients;
CREATE POLICY "Users can create clients in their tenants"
  ON public.clients
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      public.is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.tenant_id = clients.tenant_id
          AND ur.role = ANY (
            ARRAY[
              'owner'::public.app_role,
              'team_manager'::public.app_role,
              'sales_person'::public.app_role
            ]
          )
      )
    )
    AND public.client_agency_in_tenant(clients.agency_id, clients.tenant_id)
  );

DROP POLICY IF EXISTS "Users can insert clients in their tenants" ON public.clients;
CREATE POLICY "Users can insert clients in their tenants"
  ON public.clients
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      public.is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.tenant_id = clients.tenant_id
          AND ur.role = ANY (
            ARRAY[
              'owner'::public.app_role,
              'team_manager'::public.app_role,
              'sales_person'::public.app_role,
              'campaigner'::public.app_role
            ]
          )
      )
    )
    AND public.client_agency_in_tenant(clients.agency_id, clients.tenant_id)
  );

-- Integration rows: owner or super admin, and caller is a member of the row's tenant.
DROP POLICY IF EXISTS "Users can manage their own integrations" ON public.tenant_integrations;
CREATE POLICY "Users can manage their own integrations"
  ON public.tenant_integrations
  TO authenticated
  USING (
    (user_id = auth.uid() OR public.is_super_admin(auth.uid()))
    AND (
      public.is_super_admin(auth.uid())
      OR public.user_is_tenant_member(tenant_id)
    )
  )
  WITH CHECK (
    (user_id = auth.uid() OR public.is_super_admin(auth.uid()))
    AND (
      public.is_super_admin(auth.uid())
      OR public.user_is_tenant_member(tenant_id)
    )
  );

-- integration_user_permissions: scope policies to authenticated so anon does not run get_user_tenant_id.
DROP POLICY IF EXISTS "Integration owners can manage permissions" ON public.integration_user_permissions;
CREATE POLICY "Integration owners can manage permissions"
  ON public.integration_user_permissions
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      WHERE ti.id = integration_user_permissions.integration_id
        AND (
          ti.user_id = auth.uid()
          OR ti.tenant_id = public.get_user_tenant_id(auth.uid())
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      WHERE ti.id = integration_user_permissions.integration_id
        AND (
          ti.user_id = auth.uid()
          OR ti.tenant_id = public.get_user_tenant_id(auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS "Users can view their permissions" ON public.integration_user_permissions;
CREATE POLICY "Users can view their permissions"
  ON public.integration_user_permissions
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.tenant_integrations ti
      WHERE ti.id = integration_user_permissions.integration_id
        AND ti.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Super admins can manage all permissions" ON public.integration_user_permissions;
CREATE POLICY "Super admins can manage all permissions"
  ON public.integration_user_permissions
  TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- Tenant owner or org admin (tenant_users.role) for the integration's tenant.
CREATE OR REPLACE FUNCTION public.caller_is_tenant_admin(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_super_admin(auth.uid())
    OR public.caller_owns_tenant(p_tenant_id)
    OR EXISTS (
      SELECT 1
      FROM public.tenant_users tu
      WHERE tu.user_id = auth.uid()
        AND tu.tenant_id = p_tenant_id
        AND lower(tu.role) = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.caller_is_tenant_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caller_is_tenant_admin(uuid) TO authenticated, service_role;

-- Returns api_key when the caller is a tenant admin/owner; members use edge functions for secrets.
CREATE OR REPLACE FUNCTION public.tenant_integration_api_key(p_integration_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ti.api_key
  FROM public.tenant_integrations ti
  WHERE ti.id = p_integration_id
    AND public.caller_is_tenant_admin(ti.tenant_id);
$$;

REVOKE ALL ON FUNCTION public.tenant_integration_api_key(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tenant_integration_api_key(uuid) TO authenticated, service_role;

REVOKE ALL ON TABLE public.tenant_integrations FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id,
  tenant_id,
  user_id,
  integration_type,
  company_id,
  is_active,
  auto_sync_enabled,
  last_sync_at,
  settings,
  created_at,
  updated_at,
  instance_id,
  api_token_last_4,
  shared_from_integration_id,
  display_name,
  connection_visibility
) ON public.tenant_integrations TO anon, authenticated;

GRANT INSERT (
  id,
  tenant_id,
  user_id,
  integration_type,
  api_key,
  company_id,
  is_active,
  auto_sync_enabled,
  last_sync_at,
  settings,
  created_at,
  updated_at,
  instance_id,
  api_token_last_4,
  shared_from_integration_id,
  display_name,
  connection_visibility
) ON public.tenant_integrations TO authenticated;

GRANT UPDATE (
  tenant_id,
  user_id,
  integration_type,
  api_key,
  company_id,
  is_active,
  auto_sync_enabled,
  last_sync_at,
  settings,
  updated_at,
  instance_id,
  api_token_last_4,
  shared_from_integration_id,
  display_name,
  connection_visibility
) ON public.tenant_integrations TO authenticated;

GRANT DELETE ON TABLE public.tenant_integrations TO authenticated;
GRANT ALL ON TABLE public.tenant_integrations TO service_role;

-- Anon may SELECT (RLS returns no rows) but not evaluate authenticated-only policies with definer helpers.
REVOKE ALL ON TABLE public.integration_user_permissions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.integration_user_permissions TO authenticated;
GRANT SELECT ON TABLE public.integration_user_permissions TO anon;
GRANT ALL ON TABLE public.integration_user_permissions TO service_role;
