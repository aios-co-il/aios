-- Follow-up to get_user_tenant_id anon revoke (#2326): align effective tenant resolution,
-- scope RLS that calls get_user_tenant_id to authenticated, and revoke anon on role/agency helpers.
-- Supabase applies each migration file in a single database transaction.

CREATE OR REPLACE FUNCTION public.get_user_tenant_id(_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _jwt_role text;
  _caller uuid;
BEGIN
  IF _user_id IS NULL THEN
    RETURN NULL;
  END IF;

  _jwt_role := coalesce(auth.jwt() ->> 'role', '');
  _caller := auth.uid();

  IF _jwt_role = 'service_role' OR current_user::text = 'service_role' THEN
    NULL;
  ELSIF current_user::text IN ('postgres', 'supabase_admin') THEN
    NULL;
  ELSIF _caller IS NOT DISTINCT FROM _user_id THEN
    NULL;
  ELSIF _caller IS NULL AND session_user IN ('postgres', 'supabase_admin') THEN
    NULL;
  ELSE
    RETURN NULL;
  END IF;

  RETURN (
    SELECT tenant_id
    FROM (
      SELECT uat.tenant_id, 0 AS ord
      FROM public.user_active_tenant uat
      WHERE uat.user_id = _user_id
      UNION ALL
      SELECT picked.tenant_id, 1 AS ord
      FROM (
        SELECT tu.tenant_id
        FROM public.tenant_users tu
        WHERE tu.user_id = _user_id
        ORDER BY tu.created_at ASC, tu.id ASC
        LIMIT 1
      ) picked
    ) ranked
    ORDER BY ranked.ord ASC
    LIMIT 1
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_effective_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT public.get_user_tenant_id(auth.uid());
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_effective_tenant_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_effective_tenant_id() TO authenticated, service_role;

DO $revoke_helpers$
DECLARE
  _fn record;
BEGIN
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.proname = ANY (
        ARRAY[
          'has_role',
          'is_super_admin',
          'is_seo_staff',
          'user_owns_agency',
          'user_manages_agency',
          'user_has_agency_access',
          'user_has_cross_tenant_agency_access',
          'user_has_cross_tenant_client_access',
          'user_has_cross_tenant_integration_access',
          'user_has_seo_scope',
          'user_is_restricted_client_viewer',
          'user_can_access_client',
          'user_can_access_crm_table',
          'user_can_view_campaigner',
          'can_access_agency',
          'can_view_cross_tenant_campaigner',
          'get_user_agency_ids',
          'get_user_campaigner_id',
          'get_user_client_ids',
          'get_user_sales_person_id',
          'get_user_sales_person_agency_ids',
          'get_cross_tenant_campaigner_ids',
          'is_channel_member',
          'user_has_integration_permission',
          'is_user_admin_of_automation_source_tenant',
          'is_user_in_automation_source_tenant'
        ]::name[]
      )
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', _fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', _fn.sig);
  END LOOP;
END;
$revoke_helpers$;

-- Snapshot then recreate: preserve cmd, permissive flag, qual and with_check verbatim.
DO $policy_scope$
DECLARE
  _pol record;
  _sql text;
BEGIN
  CREATE TEMP TABLE _get_user_tenant_id_public_policies ON COMMIT DROP AS
    SELECT
      schemaname,
      tablename,
      policyname,
      permissive,
      cmd,
      qual,
      with_check
    FROM pg_policies p
    WHERE p.schemaname IN ('public', 'storage')
      AND p.roles IS DISTINCT FROM ARRAY['authenticated']::name[]
      AND NOT (p.roles = ARRAY['service_role']::name[])
      AND EXISTS (
        SELECT 1
        FROM unnest(
          ARRAY[
            'get_user_tenant_id',
            'has_role',
            'is_super_admin',
            'is_seo_staff',
            'user_owns_agency',
            'user_manages_agency',
            'user_has_agency_access',
            'user_has_cross_tenant_agency_access',
            'user_has_cross_tenant_client_access',
            'user_has_cross_tenant_integration_access',
            'user_has_seo_scope',
            'user_is_restricted_client_viewer',
            'user_can_access_client',
            'user_can_access_crm_table',
            'user_can_view_campaigner',
            'can_access_agency',
            'can_view_cross_tenant_campaigner',
            'get_user_agency_ids',
            'get_user_campaigner_id',
            'get_user_client_ids',
            'get_user_sales_person_id',
            'get_user_sales_person_agency_ids',
            'get_cross_tenant_campaigner_ids',
            'is_channel_member',
            'user_has_integration_permission',
            'is_user_admin_of_automation_source_tenant',
            'is_user_in_automation_source_tenant'
          ]::text[]
        ) AS fn(fn_name)
        WHERE coalesce(p.qual, '') ILIKE '%' || fn.fn_name || '%'
           OR coalesce(p.with_check, '') ILIKE '%' || fn.fn_name || '%'
      );

  FOR _pol IN
    SELECT *
    FROM _get_user_tenant_id_public_policies
    ORDER BY schemaname, tablename, policyname
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      _pol.policyname,
      _pol.schemaname,
      _pol.tablename
    );

    _sql := format(
      'CREATE POLICY %I ON %I.%I AS %s FOR %s TO authenticated',
      _pol.policyname,
      _pol.schemaname,
      _pol.tablename,
      CASE
        WHEN _pol.permissive = 'PERMISSIVE' THEN 'PERMISSIVE'
        ELSE 'RESTRICTIVE'
      END,
      _pol.cmd
    );

    IF _pol.qual IS NOT NULL THEN
      _sql := _sql || format(' USING (%s)', _pol.qual);
    END IF;

    IF _pol.with_check IS NOT NULL THEN
      _sql := _sql || format(' WITH CHECK (%s)', _pol.with_check);
    END IF;

    EXECUTE _sql;
  END LOOP;
END;
$policy_scope$;