-- SEO users see the SEO clients of every organization where they hold the
-- SEO role, not only the organization they have open.
--
-- Why: an SEO user who belongs to two organizations (Production: one user, SEO
-- in MarketingCaptain and in DMM) saw only the SEO clients of the active
-- organization. With MarketingCaptain open, the 17 active SEO clients of DMM's
-- DMM-LTD agency were hidden: their SEO and Analytics tables (agency DMM-MC,
-- shared with MarketingCaptain) still listed, but the client row was not
-- readable, so the report opened without its client and Analytics tab.
--
-- What changes:
-- 1. user_has_seo_role_in_tenant(user, tenant): true when the user is a member
--    of that tenant (tenant_users) and holds the SEO role there, through a
--    user_roles row for that tenant or the membership's own role. Membership
--    is required, so a role left behind in an organization the user was
--    removed from opens nothing.
-- 2. The clients policy "SEO users view SEO-tagged clients" and the SEO branch
--    of user_can_access_client (which crm_tables policies use) also accept a
--    client whose tenant is such an organization. The old conditions (active
--    organization, shared agency) are kept as they were, so nobody loses
--    access.
--
-- Unchanged: only SEO-tagged clients (is_seo_client or services has "seo");
-- no write access is added; owners, team managers, sales people and
-- campaigners keep their rules. No rows change and nothing is sent.

-- True when the user is a member of the tenant and holds the SEO role there.
CREATE OR REPLACE FUNCTION public.user_has_seo_role_in_tenant(_user_id uuid, _tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT _user_id IS NOT NULL
    AND _tenant_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.tenant_users tu
      WHERE tu.user_id = _user_id
        AND tu.tenant_id = _tenant_id
        AND (
          tu.role::text = 'seo'
          OR EXISTS (
            SELECT 1
            FROM public.user_roles ur
            WHERE ur.user_id = _user_id
              AND ur.tenant_id = _tenant_id
              AND ur.role = 'seo'::app_role
          )
        )
    );
$function$;

REVOKE ALL ON FUNCTION public.user_has_seo_role_in_tenant(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_seo_role_in_tenant(uuid, uuid) TO authenticated, service_role;

-- SEO users read SEO-tagged clients of the active organization, a shared
-- agency, or any organization where they hold the SEO role.
DROP POLICY IF EXISTS "SEO users view SEO-tagged clients" ON public.clients;
CREATE POLICY "SEO users view SEO-tagged clients" ON public.clients
FOR SELECT TO authenticated
USING (
  public.user_has_seo_scope(auth.uid())
  AND ((is_seo_client = true) OR (services @> '["seo"]'::jsonb))
  AND (
    (tenant_id = public.get_user_tenant_id(auth.uid()))
    OR public.user_has_cross_tenant_agency_access(auth.uid(), agency_id)
    OR public.user_has_seo_role_in_tenant(auth.uid(), tenant_id)
  )
);

-- Whether the user may work on the client; the SEO branch also accepts an
-- organization where the user holds the SEO role (rest as in the baseline).
CREATE OR REPLACE FUNCTION public.user_can_access_client(_user_id uuid, _client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH client_scope AS (
    SELECT id, tenant_id, agency_id, is_seo_client, services
    FROM public.clients
    WHERE id = _client_id
    LIMIT 1
  )
  SELECT EXISTS (
    SELECT 1
    FROM client_scope c
    WHERE
      public.is_super_admin(_user_id)
      OR (
        (public.has_role(_user_id, 'owner'::app_role) OR public.has_role(_user_id, 'agency_owner'::app_role))
        AND (
          c.tenant_id = public.get_user_tenant_id(_user_id)
          OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
        )
      )
      OR (
        EXISTS (
          SELECT 1
          FROM public.tenant_users tu
          WHERE tu.user_id = _user_id
            AND tu.role IN ('owner', 'agency_owner')
            AND (
              c.tenant_id = tu.tenant_id
              OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
            )
        )
      )
      OR (
        public.has_role(_user_id, 'team_manager'::app_role)
        AND public.user_manages_agency(_user_id, c.agency_id)
        AND (
          c.tenant_id = public.get_user_tenant_id(_user_id)
          OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
        )
      )
      OR (
        EXISTS (
          SELECT 1
          FROM public.tenant_users tu
          WHERE tu.user_id = _user_id
            AND tu.role = 'team_manager'
            AND (
              c.tenant_id = tu.tenant_id
              OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
            )
        )
        AND public.user_manages_agency(_user_id, c.agency_id)
      )
      OR (
        public.has_role(_user_id, 'sales_person'::app_role)
        AND c.agency_id = ANY(COALESCE(public.get_user_sales_person_agency_ids(_user_id), ARRAY[]::uuid[]))
      )
      OR (
        public.has_role(_user_id, 'campaigner'::app_role)
        AND c.id = ANY(COALESCE(public.get_user_client_ids(_user_id), ARRAY[]::uuid[]))
      )
      OR (
        (
          c.is_seo_client = true
          OR c.services @> '["seo"]'::jsonb
        )
        AND (
          (
            public.user_has_seo_scope(_user_id)
            AND (
              c.tenant_id = public.get_user_tenant_id(_user_id)
              OR public.user_has_cross_tenant_agency_access(_user_id, c.agency_id)
            )
          )
          OR public.user_has_seo_role_in_tenant(_user_id, c.tenant_id)
        )
      )
  );
$function$;
