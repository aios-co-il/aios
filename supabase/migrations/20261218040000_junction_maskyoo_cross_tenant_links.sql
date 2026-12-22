-- QA follow-up for 20261218010000: user_managed_agencies has no tenant_id, so
-- each link gets one owning tenant from the linked user's memberships (see
-- caller_can_manage_agency_link), and only that tenant's owners reach it;
-- writes need a read_write share; replace_user_managed_agencies resolves one
-- tenant and deletes only that tenant's links; links to agencies no tenant of
-- the user holds any more (a revoked share) are pruned by the replace RPCs, not
-- at revoke time; client_belongs_to_tenant answers only inside the caller's tenant.

-- True when the caller is a super admin or an owner of p_tenant_id, the tenant
-- holds p_agency_id (read_write when p_need_write), and p_tenant_id is the
-- link's one owning tenant: among the user's tenants that hold the agency, the
-- agency's own tenant, else the user's oldest membership. SECURITY DEFINER to
-- read other tenants' memberships; it answers only for the caller's tenant.
CREATE OR REPLACE FUNCTION public.caller_can_manage_agency_link(
  p_tenant_id uuid,
  p_user_id uuid,
  p_agency_id uuid,
  p_need_write boolean
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (
      public.is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.tenant_id = p_tenant_id
          AND ur.role = 'owner'::public.app_role
      )
    )
    AND public.tenant_holds_agency(p_tenant_id, p_agency_id, p_need_write)
    AND p_tenant_id = (
      SELECT tu.tenant_id
      FROM public.tenant_users tu
      LEFT JOIN public.agencies a
        ON a.id = p_agency_id
       AND a.tenant_id = tu.tenant_id
      WHERE tu.user_id = p_user_id
        AND public.tenant_holds_agency(tu.tenant_id, p_agency_id, false)
      ORDER BY (a.id IS NOT NULL) DESC, tu.created_at, tu.tenant_id
      LIMIT 1
    ),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.caller_can_manage_agency_link(uuid, uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.caller_can_manage_agency_link(uuid, uuid, uuid, boolean) TO authenticated, service_role;

-- Owners delete links of their tenant (a read_only share is enough to remove one).
DROP POLICY IF EXISTS "Owners can delete managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can delete managed agencies"
  ON public.user_managed_agencies
  FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'owner'::public.app_role
        AND public.caller_can_manage_agency_link(
          ur.tenant_id, user_managed_agencies.user_id, user_managed_agencies.agency_id, false
        )
    )
  );

-- Owners link their tenant's users to agencies the tenant owns or holds read_write.
DROP POLICY IF EXISTS "Owners can insert managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can insert managed agencies"
  ON public.user_managed_agencies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'owner'::public.app_role
        AND public.caller_can_manage_agency_link(
          ur.tenant_id, user_managed_agencies.user_id, user_managed_agencies.agency_id, true
        )
    )
  );

-- Owners edit their tenant's links with write access before and after the change.
DROP POLICY IF EXISTS "Owners can update managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can update managed agencies"
  ON public.user_managed_agencies
  FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'owner'::public.app_role
        AND public.caller_can_manage_agency_link(
          ur.tenant_id, user_managed_agencies.user_id, user_managed_agencies.agency_id, true
        )
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'owner'::public.app_role
        AND public.caller_can_manage_agency_link(
          ur.tenant_id, user_managed_agencies.user_id, user_managed_agencies.agency_id, true
        )
    )
  );

-- Owners see their tenant's links only.
DROP POLICY IF EXISTS "Owners can view all managed agencies" ON public.user_managed_agencies;
CREATE POLICY "Owners can view all managed agencies"
  ON public.user_managed_agencies
  FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'owner'::public.app_role
        AND public.caller_can_manage_agency_link(
          ur.tenant_id, user_managed_agencies.user_id, user_managed_agencies.agency_id, false
        )
    )
  );

-- Deletes links of p_user_id that no tenant of that user holds any more (a
-- revoked share). Such a link belongs to no tenant, so RLS hides it from every
-- owner; the caller must own p_tenant_id (or be a super admin) and p_user_id
-- must belong to it. Returns the number of links removed.
CREATE OR REPLACE FUNCTION public.prune_orphan_user_managed_agencies(
  p_tenant_id uuid,
  p_user_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  IF NOT (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = p_tenant_id
        AND ur.role = 'owner'::public.app_role
    )
  )
  OR NOT EXISTS (
    SELECT 1
    FROM public.tenant_users tu
    WHERE tu.tenant_id = p_tenant_id
      AND tu.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.user_managed_agencies uma
  WHERE uma.user_id = p_user_id
    AND NOT EXISTS (
      SELECT 1
      FROM public.tenant_users tu
      WHERE tu.user_id = p_user_id
        AND public.tenant_holds_agency(tu.tenant_id, uma.agency_id, false)
    );
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  IF v_deleted > 0 THEN
    RAISE NOTICE 'prune_orphan_user_managed_agencies: removed % link(s) of user % that no tenant of the user holds',
      v_deleted, p_user_id;
  END IF;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.prune_orphan_user_managed_agencies(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_orphan_user_managed_agencies(uuid, uuid) TO authenticated, service_role;

-- Deletes agency links of a sales person whose tenant no longer holds the agency
-- (a revoked share); the owner policy hides those rows from the owner. The
-- caller must own the sales person's tenant (or be a super admin).
CREATE OR REPLACE FUNCTION public.prune_orphan_sales_person_agencies(
  p_sales_person_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_deleted integer;
BEGIN
  SELECT sp.tenant_id INTO v_tenant
  FROM public.sales_people sp
  WHERE sp.id = p_sales_person_id;

  IF v_tenant IS NULL OR NOT (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = v_tenant
        AND ur.role = 'owner'::public.app_role
    )
  ) THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.sales_person_agencies spa
  WHERE spa.sales_person_id = p_sales_person_id
    AND NOT public.tenant_holds_agency(v_tenant, spa.agency_id, false);
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  IF v_deleted > 0 THEN
    RAISE NOTICE 'prune_orphan_sales_person_agencies: removed % link(s) of sales person % to agencies tenant % no longer holds',
      v_deleted, p_sales_person_id, v_tenant;
  END IF;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.prune_orphan_sales_person_agencies(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_orphan_sales_person_agencies(uuid) TO authenticated, service_role;

-- Atomic sales-person agency assignment: inserts before deletes so RLS denials
-- do not wipe links, then links to agencies the tenant no longer holds are pruned.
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

  PERFORM public.prune_orphan_sales_person_agencies(p_sales_person_id);
END;
$$;

REVOKE ALL ON FUNCTION public.replace_sales_person_agencies(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_sales_person_agencies(uuid, uuid[]) TO authenticated, service_role;

-- The tenant the caller edits p_user_id's managed agencies in: the caller's
-- active tenant when the caller owns it (or is a super admin) and the user
-- belongs to it, else the only tenant that qualifies; several candidates raise
-- instead of guessing. SECURITY DEFINER because owners see tenant_users of
-- their active tenant only.
CREATE OR REPLACE FUNCTION public.resolve_managed_agencies_tenant(p_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_is_super boolean;
  v_tenant uuid;
  v_candidates uuid[];
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;
  v_is_super := public.is_super_admin(v_caller);

  SELECT uat.tenant_id INTO v_tenant
  FROM public.user_active_tenant uat
  WHERE uat.user_id = v_caller
    AND EXISTS (
      SELECT 1
      FROM public.tenant_users tu
      WHERE tu.tenant_id = uat.tenant_id
        AND tu.user_id = p_user_id
    )
    AND (
      v_is_super
      OR EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = v_caller
          AND ur.tenant_id = uat.tenant_id
          AND ur.role = 'owner'::public.app_role
      )
    );

  IF v_tenant IS NULL THEN
    SELECT array_agg(DISTINCT ur.tenant_id) INTO v_candidates
    FROM public.user_roles ur
    JOIN public.tenant_users tu
      ON tu.user_id = p_user_id
     AND tu.tenant_id = ur.tenant_id
    WHERE ur.user_id = v_caller
      AND ur.role = 'owner'::public.app_role;

    IF v_candidates IS NULL AND v_is_super THEN
      SELECT array_agg(DISTINCT tu.tenant_id) INTO v_candidates
      FROM public.tenant_users tu
      WHERE tu.user_id = p_user_id;
    END IF;

    IF cardinality(v_candidates) > 1 THEN
      RAISE EXCEPTION 'ambiguous tenant: switch the active tenant to the user''s tenant';
    END IF;
    v_tenant := v_candidates[1];
  END IF;

  IF v_tenant IS NULL THEN
    IF v_is_super THEN
      RAISE EXCEPTION 'user not found in tenant';
    END IF;
    RAISE EXCEPTION 'permission denied' USING ERRCODE = '42501';
  END IF;
  RETURN v_tenant;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_managed_agencies_tenant(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_managed_agencies_tenant(uuid) TO authenticated, service_role;

-- Atomic managed-agency assignment in the tenant resolve_managed_agencies_tenant picks.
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
  v_skipped bigint;
BEGIN
  v_tenant := public.resolve_managed_agencies_tenant(p_user_id);

  -- New links need write access; a link the tenant already has may stay on a read_only share.
  IF EXISTS (
    SELECT 1
    FROM unnest(v_ids) AS req(agency_id)
    WHERE NOT public.caller_can_manage_agency_link(v_tenant, p_user_id, req.agency_id, true)
      AND NOT (
        public.caller_can_manage_agency_link(v_tenant, p_user_id, req.agency_id, false)
        AND EXISTS (
          SELECT 1
          FROM public.user_managed_agencies uma
          WHERE uma.user_id = p_user_id
            AND uma.agency_id = req.agency_id
        )
      )
  ) THEN
    RAISE EXCEPTION 'agency not accessible to tenant';
  END IF;

  -- Inserts succeed before deletes so a denied id never leaves the user with zero links.
  INSERT INTO public.user_managed_agencies (user_id, agency_id)
  SELECT DISTINCT p_user_id, req.agency_id
  FROM unnest(v_ids) AS req(agency_id)
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.user_managed_agencies uma
    WHERE uma.user_id = p_user_id
      AND uma.agency_id = req.agency_id
  )
  ON CONFLICT (user_id, agency_id) DO NOTHING;

  -- Counts only links the caller's RLS shows; hidden links stay unreported so the notice is no oracle.
  SELECT count(*) INTO v_skipped
  FROM public.user_managed_agencies uma
  WHERE uma.user_id = p_user_id
    AND NOT (uma.agency_id = ANY (v_ids))
    AND NOT public.caller_can_manage_agency_link(v_tenant, p_user_id, uma.agency_id, false);
  IF v_skipped > 0 THEN
    RAISE NOTICE 'replace_user_managed_agencies: kept % link(s) of user % owned by a tenant other than %',
      v_skipped, p_user_id, v_tenant;
  END IF;

  DELETE FROM public.user_managed_agencies uma
  WHERE uma.user_id = p_user_id
    AND NOT (uma.agency_id = ANY (v_ids))
    AND public.caller_can_manage_agency_link(v_tenant, p_user_id, uma.agency_id, false);

  PERFORM public.prune_orphan_user_managed_agencies(v_tenant, p_user_id);
END;
$$;

REVOKE ALL ON FUNCTION public.replace_user_managed_agencies(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_user_managed_agencies(uuid, uuid[]) TO authenticated, service_role;

COMMENT ON FUNCTION public.replace_sales_person_agencies(uuid, uuid[]) IS
  'Owner-only agency links for a sales person. Valid ids are inserted before omitted ids are deleted. Links to agencies the sales person''s tenant no longer holds (a revoked share) are pruned on every call.';

COMMENT ON FUNCTION public.replace_user_managed_agencies(uuid, uuid[]) IS
  'Owner-only managed-agency links for a team manager in one tenant (the caller''s active tenant, else the only qualifying tenant). Only links that tenant owns are replaced: new links need the agency owned or shared read_write, an existing link on a read_only share may be kept or removed. Links no tenant of the user holds any more (a revoked share) are pruned on every call.';

-- True when client_id belongs to tenant_id and the caller may read that tenant
-- (caller_can_read_tenant); false otherwise, so it is no oracle for other tenants.
-- Super admins skip this check through the maskyoo policy's own branch.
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
    AND public.caller_can_read_tenant(p_tenant_id)
    AND EXISTS (
      SELECT 1
      FROM public.clients c
      WHERE c.id = p_client_id
        AND c.tenant_id = p_tenant_id
    );
$$;

REVOKE ALL ON FUNCTION public.client_belongs_to_tenant(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.client_belongs_to_tenant(uuid, uuid) TO authenticated, service_role;
