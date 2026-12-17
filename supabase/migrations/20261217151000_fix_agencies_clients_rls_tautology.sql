-- Fix tautological ur.tenant_id = ur.tenant_id checks on agencies/clients (and related) RLS.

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

DROP POLICY IF EXISTS "Users can create leads in their tenants" ON public.leads;
CREATE POLICY "Users can create leads in their tenants"
  ON public.leads
  FOR INSERT
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = leads.tenant_id
        AND ur.role = ANY (
          ARRAY[
            'owner'::public.app_role,
            'team_manager'::public.app_role,
            'campaigner'::public.app_role,
            'sales_person'::public.app_role
          ]
        )
    )
  );

DROP POLICY IF EXISTS "Users can update leads in their tenants" ON public.leads;
CREATE POLICY "Users can update leads in their tenants"
  ON public.leads
  FOR UPDATE
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = leads.tenant_id
        AND ur.role = ANY (
          ARRAY[
            'owner'::public.app_role,
            'team_manager'::public.app_role,
            'campaigner'::public.app_role,
            'sales_person'::public.app_role
          ]
        )
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = leads.tenant_id
        AND ur.role = ANY (
          ARRAY[
            'owner'::public.app_role,
            'team_manager'::public.app_role,
            'campaigner'::public.app_role,
            'sales_person'::public.app_role
          ]
        )
    )
  );

DROP POLICY IF EXISTS "Users can manage their own integrations" ON public.tenant_integrations;
CREATE POLICY "Users can manage their own integrations"
  ON public.tenant_integrations
  USING (
  (
    user_id = auth.uid()
    OR public.is_super_admin(auth.uid())
  )
  AND (
    public.is_super_admin(auth.uid())
    OR public.user_is_tenant_member(tenant_id)
  )
  )
  WITH CHECK (
  (
    user_id = auth.uid()
    OR public.is_super_admin(auth.uid())
  )
  AND (
    public.is_super_admin(auth.uid())
    OR public.user_is_tenant_member(tenant_id)
  )
  );