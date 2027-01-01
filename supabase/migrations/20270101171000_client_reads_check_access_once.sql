-- Reading clients, and clients with their teams, called the access helpers again for every row.
-- Each policy below keeps its condition and reads what depends only on the signed-in person once
-- per query, so the same people see the same rows. What people may write is unchanged.

-- Agencies that other organizations share with the signed-in person's active organization: the list
-- form of user_has_cross_tenant_agency_access for the caller.
CREATE OR REPLACE FUNCTION public.my_shared_agency_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT ARRAY(
    SELECT ata.agency_id
    FROM public.agency_tenant_access ata
    WHERE ata.accessing_tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
  );
$$;

REVOKE ALL ON FUNCTION public.my_shared_agency_ids() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_shared_agency_ids() TO authenticated, service_role;

-- Agencies the signed-in person manages: the list form of user_manages_agency for the caller.
CREATE OR REPLACE FUNCTION public.my_managed_agency_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT ARRAY(
    SELECT uma.agency_id
    FROM public.user_managed_agencies uma
    WHERE uma.user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.my_managed_agency_ids() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_managed_agency_ids() TO authenticated, service_role;

-- Campaigners read the clients assigned to them.
ALTER POLICY "Campaigners view assigned clients" ON public.clients
  USING (
    (SELECT public.has_role(auth.uid(), 'campaigner'::public.app_role))
    AND id = ANY ((SELECT public.get_user_client_ids(auth.uid()))::uuid[])
  );

-- Owners read every client of their active organization.
ALTER POLICY "Owners view all clients in tenant" ON public.clients
  USING (
    tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
    AND (SELECT public.has_role(auth.uid(), 'owner'::public.app_role))
  );

-- Sales people read the clients of their agencies in the active organization.
ALTER POLICY "Sales people can view clients from their agencies" ON public.clients
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
      AND agency_id = ANY ((SELECT public.get_user_sales_person_agency_ids(auth.uid()))::uuid[])
    )
  );

-- Members who aren't limited to assigned clients read the clients of agencies shared with their
-- active organization.
ALTER POLICY "Shared-agency cross-tenant client view" ON public.clients
  USING (
    NOT (SELECT public.user_is_restricted_client_viewer(auth.uid()))
    AND agency_id IS NOT NULL
    AND agency_id = ANY ((SELECT public.my_shared_agency_ids())::uuid[])
  );

-- Team managers read the clients of agencies they manage, in the active organization or shared with it.
ALTER POLICY "Team managers view clients from managed agencies" ON public.clients
  USING (
    (SELECT public.has_role(auth.uid(), 'team_manager'::public.app_role))
    AND agency_id = ANY ((SELECT public.my_managed_agency_ids())::uuid[])
    AND (
      tenant_id = (SELECT public.get_effective_tenant_id())
      OR agency_id = ANY ((SELECT public.my_shared_agency_ids())::uuid[])
    )
  );

-- Super admins read the clients of organizations that allow it (two policies with one condition).
ALTER POLICY "Super admins can view clients with permission" ON public.clients
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    AND tenant_id IN (SELECT t.id FROM public.tenants t WHERE t.allow_super_admin_access = true)
  );

ALTER POLICY "Super admins view clients with permission" ON public.clients
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    AND tenant_id IN (SELECT t.id FROM public.tenants t WHERE t.allow_super_admin_access = true)
  );

-- The same condition for what super admins manage; its check on written rows stays as it was.
ALTER POLICY "Super admins can manage clients with permission" ON public.clients
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    AND tenant_id IN (SELECT t.id FROM public.tenants t WHERE t.allow_super_admin_access = true)
  );

-- Members who aren't limited to assigned clients read the teams of clients in agencies shared with
-- their active organization.
ALTER POLICY "Shared-agency cross-tenant client_team view" ON public.client_team
  USING (
    NOT (SELECT public.user_is_restricted_client_viewer(auth.uid()))
    AND client_id IN (
      SELECT c.id
      FROM public.clients c
      WHERE c.agency_id IS NOT NULL
        AND c.agency_id = ANY ((SELECT public.my_shared_agency_ids())::uuid[])
    )
  );
