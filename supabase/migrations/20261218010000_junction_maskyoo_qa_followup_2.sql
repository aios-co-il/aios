-- QA follow-up for 20261217233000 (runs after 20261218003000 lead pipeline guard):
-- maskyoo tenant client check without clients RLS, user_managed_agencies shared
-- agencies + atomic replace RPC.

-- True when client_id belongs to tenant_id (no caller clients RLS); false when either is null.
CREATE OR REPLACE FUNCTION public.client_belongs_to_tenant(
  p_client_id uuid,
  p_tenant_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_client_id IS NOT NULL
    AND p_tenant_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.clients c
      WHERE c.id = p_client_id
        AND c.tenant_id = p_tenant_id
    );
$$;

REVOKE ALL ON FUNCTION public.client_belongs_to_tenant(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_belongs_to_tenant(uuid, uuid) TO authenticated, service_role;

-- Owner-managed agencies: agencies the owner tenant holds (owned or shared) for users in that tenant.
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
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'::public.app_role
          AND public.tenant_holds_agency(ur.tenant_id, user_managed_agencies.agency_id, false)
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
        FROM public.user_roles ur
        JOIN public.tenant_users tu
          ON tu.user_id = user_managed_agencies.user_id
         AND tu.tenant_id = ur.tenant_id
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'::public.app_role
          AND public.tenant_holds_agency(ur.tenant_id, user_managed_agencies.agency_id, false)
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
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'::public.app_role
          AND public.tenant_holds_agency(ur.tenant_id, user_managed_agencies.agency_id, false)
      )
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.has_role(auth.uid(), 'owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.tenant_users tu
          ON tu.user_id = user_managed_agencies.user_id
         AND tu.tenant_id = ur.tenant_id
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'::public.app_role
          AND public.tenant_holds_agency(ur.tenant_id, user_managed_agencies.agency_id, false)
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
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'::public.app_role
          AND public.tenant_holds_agency(ur.tenant_id, user_managed_agencies.agency_id, false)
      )
    )
  );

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
        OR public.client_belongs_to_tenant(
          maskyoo_numbers.client_id,
          maskyoo_numbers.tenant_id
        )
      )
    )
  );

-- Atomic managed-agency assignment for team managers (shared agencies allowed like sales people).
CREATE OR REPLACE FUNCTION public.replace_user_managed_agencies(
  p_user_id uuid,
  p_agency_ids uuid[] DEFAULT ARRAY[]::uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_ids uuid[] := coalesce(p_agency_ids, ARRAY[]::uuid[]);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  SELECT ur.tenant_id INTO v_tenant
  FROM public.user_roles ur
  JOIN public.tenant_users tu
    ON tu.user_id = p_user_id
   AND tu.tenant_id = ur.tenant_id
  WHERE ur.user_id = auth.uid()
    AND ur.role = 'owner'::public.app_role
  LIMIT 1;

  IF v_tenant IS NULL AND NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  IF public.is_super_admin(auth.uid()) AND v_tenant IS NULL THEN
    SELECT tu.tenant_id INTO v_tenant
    FROM public.tenant_users tu
    WHERE tu.user_id = p_user_id
    ORDER BY tu.created_at NULLS LAST
    LIMIT 1;
  END IF;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'user not found in tenant';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(v_ids) AS req(agency_id)
    WHERE NOT public.tenant_holds_agency(v_tenant, req.agency_id, false)
  ) THEN
    RAISE EXCEPTION 'agency not accessible to tenant';
  END IF;

  -- Inserts succeed before deletes so a denied id never leaves the user with zero links.
  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  SELECT p_user_id, req.agency_id
  FROM unnest(v_ids) AS req(agency_id)
  ON CONFLICT (user_id, agency_id) DO NOTHING;

  DELETE FROM public.user_managed_agencies uma
  WHERE uma.user_id = p_user_id
    AND NOT (uma.agency_id = ANY (v_ids));

  -- Links to agencies this tenant no longer holds are not removed unless the owner
  -- clears them from p_agency_ids; read-only share revocation keeps existing rows.
END;
$$;

REVOKE ALL ON FUNCTION public.replace_user_managed_agencies(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_user_managed_agencies(uuid, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.replace_user_managed_agencies(uuid, uuid[]) TO service_role;

COMMENT ON FUNCTION public.replace_sales_person_agencies(uuid, uuid[]) IS
  'Owner-only agency links for a sales person. Valid ids are inserted before stale ids are deleted. Rows for agencies the tenant no longer holds remain until explicitly omitted from p_agency_ids.';

COMMENT ON FUNCTION public.replace_user_managed_agencies(uuid, uuid[]) IS
  'Owner-only managed-agency links for a team manager. Shared agencies follow tenant_holds_agency. Rows for agencies the tenant no longer holds remain until explicitly omitted from p_agency_ids.';