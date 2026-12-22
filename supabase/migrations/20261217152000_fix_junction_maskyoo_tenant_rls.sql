-- Tenant-scope owner junction tables, maskyoo campaigner reads, and user-keyed inserts.

DROP POLICY IF EXISTS "Owners can manage sales_person_agencies" ON public.sales_person_agencies;
CREATE POLICY "Owners can manage sales_person_agencies"
  ON public.sales_person_agencies
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.sales_people sp
        JOIN public.agencies a ON a.id = sales_person_agencies.agency_id
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = sp.tenant_id
        WHERE sp.id = sales_person_agencies.sales_person_id
          AND sp.tenant_id = a.tenant_id
      )
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.sales_people sp
        JOIN public.agencies a ON a.id = sales_person_agencies.agency_id
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = sp.tenant_id
        WHERE sp.id = sales_person_agencies.sales_person_id
          AND sp.tenant_id = a.tenant_id
      )
    )
  );

DROP POLICY IF EXISTS "Owners can delete managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can delete managed agencies"
  ON public.user_managed_agencies
  FOR DELETE
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.agencies a
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = a.tenant_id
        WHERE a.id = user_managed_agencies.agency_id
      )
    )
  );

DROP POLICY IF EXISTS "Owners can insert managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can insert managed agencies"
  ON public.user_managed_agencies
  FOR INSERT
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.agencies a
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = a.tenant_id
        WHERE a.id = user_managed_agencies.agency_id
      )
    )
  );

DROP POLICY IF EXISTS "Owners can update managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can update managed agencies"
  ON public.user_managed_agencies
  FOR UPDATE
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.agencies a
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = a.tenant_id
        WHERE a.id = user_managed_agencies.agency_id
      )
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.agencies a
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = a.tenant_id
        WHERE a.id = user_managed_agencies.agency_id
      )
    )
  );

DROP POLICY IF EXISTS "Owners can view all managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can view all managed agencies"
  ON public.user_managed_agencies
  FOR SELECT
  USING (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.agencies a
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = a.tenant_id
        WHERE a.id = user_managed_agencies.agency_id
      )
    )
  );

DROP POLICY IF EXISTS "Campaigners view maskyoo_numbers" ON public.maskyoo_numbers;
CREATE POLICY "Campaigners view maskyoo_numbers"
  ON public.maskyoo_numbers
  FOR SELECT
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = maskyoo_numbers.tenant_id
        AND ur.role::text = ANY (ARRAY['owner', 'team_manager'])
    )
    OR (
      (
        public.has_role(auth.uid(), 'campaigner'::public.app_role)
        OR public.has_role(auth.uid(), 'seo'::public.app_role)
      )
      AND (
        maskyoo_numbers.client_id = ANY (public.get_user_client_ids(auth.uid()))
        OR (
          maskyoo_numbers.client_id IS NULL
          AND maskyoo_numbers.tenant_id = public.get_user_tenant_id(auth.uid())
        )
      )
    )
  );

-- Personal Gmail settings: tenant_id must match membership on insert/update.
DROP POLICY IF EXISTS gmail_allowed_labels_own ON public.gmail_allowed_labels;
CREATE POLICY gmail_allowed_labels_own ON public.gmail_allowed_labels
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      public.is_super_admin((SELECT auth.uid()))
      OR public.user_is_tenant_member(tenant_id)
    )
  );

DROP POLICY IF EXISTS gmail_blocked_senders_own ON public.gmail_blocked_senders;
CREATE POLICY gmail_blocked_senders_own ON public.gmail_blocked_senders
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      public.is_super_admin((SELECT auth.uid()))
      OR public.user_is_tenant_member(tenant_id)
    )
  );

DROP POLICY IF EXISTS gmail_category_rules_own ON public.gmail_category_rules;
CREATE POLICY gmail_category_rules_own ON public.gmail_category_rules
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      public.is_super_admin((SELECT auth.uid()))
      OR public.user_is_tenant_member(tenant_id)
    )
  );

DROP POLICY IF EXISTS gmail_message_categories_own ON public.gmail_message_categories;
CREATE POLICY gmail_message_categories_own ON public.gmail_message_categories
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      public.is_super_admin((SELECT auth.uid()))
      OR public.user_is_tenant_member(tenant_id)
    )
  );

DROP POLICY IF EXISTS user_workspace_layout_own ON public.user_workspace_layout;
CREATE POLICY user_workspace_layout_own ON public.user_workspace_layout
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      public.is_super_admin((SELECT auth.uid()))
      OR public.user_is_tenant_member(tenant_id)
    )
  );