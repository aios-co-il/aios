-- Fix tautological ur.tenant_id = ur.tenant_id checks on agencies/clients (and related) RLS.

-- Owners insert agencies only when their owner role is for the new row's tenant.
DROP POLICY IF EXISTS "Owners can create agencies in their tenants" ON public.agencies;
CREATE POLICY "Owners can create agencies in their tenants"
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

-- Duplicate owner INSERT policy from baseline; same tenant binding on WITH CHECK.
DROP POLICY IF EXISTS "Owners can insert agencies" ON public.agencies;
CREATE POLICY "Owners can insert agencies"
  ON public.agencies
  FOR INSERT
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

DROP POLICY IF EXISTS "Owners can update agencies in their tenants" ON public.agencies;
CREATE POLICY "Owners can update agencies in their tenants"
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

-- Staff create clients only when user_roles.tenant_id matches the client row.
DROP POLICY IF EXISTS "Users can create clients in their tenants" ON public.clients;
CREATE POLICY "Users can create clients in their tenants"
  ON public.clients
  FOR INSERT
  TO authenticated
  WITH CHECK (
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
  );

DROP POLICY IF EXISTS "Users can insert clients in their tenants" ON public.clients;
CREATE POLICY "Users can insert clients in their tenants"
  ON public.clients
  FOR INSERT
  WITH CHECK (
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
  );

-- Leads INSERT/UPDATE tautology was fixed in 20261207160000_leads_rls_initplan; do not replace here.

-- Integration rows require owner identity and tenant membership on read and write.
DROP POLICY IF EXISTS "Users can manage their own integrations" ON public.tenant_integrations;
CREATE POLICY "Users can manage their own integrations"
  ON public.tenant_integrations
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