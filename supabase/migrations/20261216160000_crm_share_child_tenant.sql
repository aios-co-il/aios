-- CRM tables and dashboards shared into child tenants (create-org-for-client).

CREATE TABLE IF NOT EXISTS public.crm_tables_shared_tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crm_table_id uuid NOT NULL REFERENCES public.crm_tables (id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  shared_by uuid REFERENCES auth.users (id),
  shared_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT crm_tables_shared_tenants_crm_table_id_tenant_id_key UNIQUE (crm_table_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_ctst_table ON public.crm_tables_shared_tenants (crm_table_id);
CREATE INDEX IF NOT EXISTS idx_ctst_tenant ON public.crm_tables_shared_tenants (tenant_id);

ALTER TABLE public.crm_tables_shared_tenants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.crm_tables_shared_tenants FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_tables_shared_tenants TO authenticated;
GRANT ALL ON TABLE public.crm_tables_shared_tenants TO service_role;

CREATE POLICY tenant_members_manage_ctst
  ON public.crm_tables_shared_tenants
  TO authenticated
  USING (
    public.is_super_admin ((SELECT auth.uid ()))
    OR tenant_id IN (
      SELECT tu.tenant_id
      FROM public.tenant_users AS tu
      WHERE tu.user_id = (SELECT auth.uid ())
    )
  );

CREATE TABLE IF NOT EXISTS public.crm_dashboards_shared_tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dashboard_id uuid NOT NULL REFERENCES public.crm_dashboards (id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  shared_by uuid REFERENCES auth.users (id),
  shared_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT crm_dashboards_shared_tenants_dashboard_id_tenant_id_key UNIQUE (dashboard_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_cdst_dashboard ON public.crm_dashboards_shared_tenants (dashboard_id);
CREATE INDEX IF NOT EXISTS idx_cdst_tenant ON public.crm_dashboards_shared_tenants (tenant_id);

ALTER TABLE public.crm_dashboards_shared_tenants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.crm_dashboards_shared_tenants FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_dashboards_shared_tenants TO authenticated;
GRANT ALL ON TABLE public.crm_dashboards_shared_tenants TO service_role;

CREATE POLICY tenant_members_manage_cdst
  ON public.crm_dashboards_shared_tenants
  TO authenticated
  USING (
    public.is_super_admin ((SELECT auth.uid ()))
    OR tenant_id IN (
      SELECT tu.tenant_id
      FROM public.tenant_users AS tu
      WHERE tu.user_id = (SELECT auth.uid ())
    )
  );

CREATE OR REPLACE FUNCTION public.user_can_access_crm_table(_user_id uuid, _table_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH table_scope AS (
    SELECT id, tenant_id, agency_id, client_id
    FROM public.crm_tables
    WHERE id = _table_id
    LIMIT 1
  )
  SELECT EXISTS (
    SELECT 1
    FROM table_scope AS t
    WHERE
      public.is_super_admin(_user_id)
      OR (
        t.client_id IS NOT NULL
        AND public.user_can_access_client(_user_id, t.client_id)
      )
      OR (
        NOT public.user_is_restricted_client_viewer(_user_id)
        AND t.client_id IS NULL
        AND (
          t.tenant_id = public.get_user_tenant_id(_user_id)
          OR public.user_has_cross_tenant_agency_access(_user_id, t.agency_id)
        )
      )
      OR EXISTS (
        SELECT 1
        FROM public.crm_tables_shared_tenants AS st
        JOIN public.client_tenant_provisions AS ctp
          ON ctp.child_tenant_id = st.tenant_id
        WHERE st.crm_table_id = t.id
          AND st.tenant_id = public.get_user_tenant_id(_user_id)
          AND t.client_id = ctp.source_client_id
          AND ctp.child_client_id IS NOT NULL
          AND public.user_can_access_client(_user_id, ctp.child_client_id)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.user_can_access_crm_dashboard(_user_id uuid, _dashboard_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH dash AS (
    SELECT id, tenant_id, agency_id, client_id
    FROM public.crm_dashboards
    WHERE id = _dashboard_id
    LIMIT 1
  )
  SELECT EXISTS (
    SELECT 1
    FROM dash AS d
    WHERE
      public.is_super_admin(_user_id)
      OR (
        d.client_id IS NOT NULL
        AND public.user_can_access_client(_user_id, d.client_id)
      )
      OR (
        NOT public.user_is_restricted_client_viewer(_user_id)
        AND d.client_id IS NULL
        AND (
          d.tenant_id = public.get_user_tenant_id(_user_id)
          OR public.user_has_cross_tenant_agency_access(_user_id, d.agency_id)
        )
      )
      OR EXISTS (
        SELECT 1
        FROM public.crm_dashboards_shared_tenants AS st
        JOIN public.client_tenant_provisions AS ctp
          ON ctp.child_tenant_id = st.tenant_id
        WHERE st.dashboard_id = d.id
          AND st.tenant_id = public.get_user_tenant_id(_user_id)
          AND d.client_id = ctp.source_client_id
          AND ctp.child_client_id IS NOT NULL
          AND public.user_can_access_client(_user_id, ctp.child_client_id)
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.user_can_access_crm_dashboard(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can view dashboards by role scope" ON public.crm_dashboards;
CREATE POLICY "Users can view dashboards by role scope"
  ON public.crm_dashboards
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_crm_dashboard(auth.uid(), id));