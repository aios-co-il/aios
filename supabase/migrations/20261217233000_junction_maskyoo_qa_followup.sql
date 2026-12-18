-- QA follow-up for 20261217152000: restore TO authenticated, shared agencies, uma user scope, maskyoo client scope.

-- Owners may link a sales person to agencies their tenant holds (owned or shared).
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
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = sp.tenant_id
        WHERE sp.id = sales_person_agencies.sales_person_id
          AND public.tenant_holds_agency(sp.tenant_id, sales_person_agencies.agency_id, false)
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
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = sp.tenant_id
        WHERE sp.id = sales_person_agencies.sales_person_id
          AND public.tenant_holds_agency(sp.tenant_id, sales_person_agencies.agency_id, false)
      )
    )
  );

DROP POLICY IF EXISTS "Owners can delete managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can delete managed agencies"
  ON public.user_managed_agencies
  FOR DELETE
  TO authenticated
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
  TO authenticated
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
      AND EXISTS (
        SELECT 1
        FROM public.tenant_users tu
        JOIN public.agencies a ON a.id = user_managed_agencies.agency_id
        WHERE tu.user_id = user_managed_agencies.user_id
          AND tu.tenant_id = a.tenant_id
      )
    )
  );

DROP POLICY IF EXISTS "Owners can update managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can update managed agencies"
  ON public.user_managed_agencies
  FOR UPDATE
  TO authenticated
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
      AND EXISTS (
        SELECT 1
        FROM public.tenant_users tu
        JOIN public.agencies a ON a.id = user_managed_agencies.agency_id
        WHERE tu.user_id = user_managed_agencies.user_id
          AND tu.tenant_id = a.tenant_id
      )
    )
  );

DROP POLICY IF EXISTS "Owners can view all managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can view all managed agencies"
  ON public.user_managed_agencies
  FOR SELECT
  TO authenticated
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
  TO authenticated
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

-- Owner/team_manager writes: client_id must belong to the row tenant when set.
DROP POLICY IF EXISTS "Tenant managers manage maskyoo_numbers" ON public.maskyoo_numbers;
CREATE POLICY "Tenant managers manage maskyoo_numbers"
  ON public.maskyoo_numbers
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = maskyoo_numbers.tenant_id
        AND ur.role::text = ANY (ARRAY['owner', 'team_manager'])
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.tenant_id = maskyoo_numbers.tenant_id
          AND ur.role::text = ANY (ARRAY['owner', 'team_manager'])
      )
      AND (
        maskyoo_numbers.client_id IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.clients c
          WHERE c.id = maskyoo_numbers.client_id
            AND c.tenant_id = maskyoo_numbers.tenant_id
        )
      )
    )
  );

-- Atomic sales-person agency assignment: inserts before deletes so RLS denials do not wipe links.
CREATE OR REPLACE FUNCTION public.replace_sales_person_agencies(
  p_sales_person_id uuid,
  p_agency_ids uuid[] DEFAULT ARRAY[]::uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sp_tenant uuid;
  v_ids uuid[] := coalesce(p_agency_ids, ARRAY[]::uuid[]);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  IF NOT (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.sales_people sp
        JOIN public.user_roles ur
          ON ur.user_id = auth.uid()
         AND ur.role = 'owner'::public.app_role
         AND ur.tenant_id = sp.tenant_id
        WHERE sp.id = p_sales_person_id
      )
    )
  ) THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  SELECT sp.tenant_id INTO v_sp_tenant
  FROM public.sales_people sp
  WHERE sp.id = p_sales_person_id;

  IF v_sp_tenant IS NULL THEN
    RAISE EXCEPTION 'sales person not found';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(v_ids) AS req(agency_id)
    WHERE NOT public.tenant_holds_agency(v_sp_tenant, req.agency_id, false)
  ) THEN
    RAISE EXCEPTION 'agency not accessible to sales person tenant';
  END IF;

  INSERT INTO public.sales_person_agencies (sales_person_id, agency_id)
  SELECT p_sales_person_id, req.agency_id
  FROM unnest(v_ids) AS req(agency_id)
  ON CONFLICT (sales_person_id, agency_id) DO NOTHING;

  DELETE FROM public.sales_person_agencies spa
  WHERE spa.sales_person_id = p_sales_person_id
    AND NOT (spa.agency_id = ANY (v_ids));
END;
$$;

REVOKE ALL ON FUNCTION public.replace_sales_person_agencies(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_sales_person_agencies(uuid, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.replace_sales_person_agencies(uuid, uuid[]) TO service_role;
