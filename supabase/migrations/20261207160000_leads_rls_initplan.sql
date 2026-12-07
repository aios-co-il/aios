-- Lead list and search took ~1s per query for a 2k-lead tenant because the
-- leads policies called auth.uid() and the role helpers once per row.
-- Wrapping the user-only calls in (select ...) makes Postgres run them once
-- per statement (InitPlan). Who can see or change which lead is unchanged.
-- The two SELECT-only super-admin policies duplicated the ALL policy and are dropped.

drop policy if exists "Super admins can view leads with permission" on public.leads;
drop policy if exists "Super admins view leads with permission" on public.leads;

-- Owners see every lead of their tenant.
drop policy if exists "Owners view all leads in tenant" on public.leads;
create policy "Owners view all leads in tenant"
  on public.leads for select
  using (
    tenant_id = (select public.get_user_tenant_id((select auth.uid())))
    and (select public.has_role((select auth.uid()), 'owner'::public.app_role))
  );

-- Sales people see leads assigned to them (directly or via lead_sales_people)
-- and leads of agencies they reach across tenants.
drop policy if exists "Sales people view assigned leads" on public.leads;
create policy "Sales people view assigned leads"
  on public.leads for select
  to authenticated
  using (
    (select public.has_role((select auth.uid()), 'sales_person'::public.app_role))
    and (
      (
        tenant_id = (select public.get_user_tenant_id((select auth.uid())))
        and (
          sales_person_id = (select public.get_user_sales_person_id((select auth.uid())))
          or exists (
            select 1
            from public.lead_sales_people lsp
            where lsp.lead_id = leads.id
              and lsp.tenant_id = leads.tenant_id
              and lsp.sales_person_id = (select public.get_user_sales_person_id((select auth.uid())))
          )
        )
      )
      or public.user_has_cross_tenant_agency_access((select auth.uid()), agency_id)
    )
  );

-- Super admins manage leads of tenants that allow super-admin access.
drop policy if exists "Super admins can manage leads with permission" on public.leads;
create policy "Super admins can manage leads with permission"
  on public.leads for all
  using (
    (select public.is_super_admin((select auth.uid())))
    and (select t.allow_super_admin_access from public.tenants t where t.id = leads.tenant_id) = true
  )
  with check (
    (select public.is_super_admin((select auth.uid())))
    and (select t.allow_super_admin_access from public.tenants t where t.id = leads.tenant_id) = true
  );

-- Team managers see leads of the agencies they manage.
drop policy if exists "Team managers view leads from managed agencies" on public.leads;
create policy "Team managers view leads from managed agencies"
  on public.leads for select
  using (
    (select public.has_role((select auth.uid()), 'team_manager'::public.app_role))
    and agency_id is not null
    and public.user_manages_agency((select auth.uid()), agency_id)
    and (
      tenant_id = (select public.get_effective_tenant_id())
      or public.user_has_cross_tenant_agency_access((select auth.uid()), agency_id)
    )
  );

-- Tenant members with a lead role create leads in their tenant.
drop policy if exists "Users can create leads in their tenants" on public.leads;
create policy "Users can create leads in their tenants"
  on public.leads for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.user_roles ur
      where ur.user_id = (select auth.uid())
        and ur.tenant_id = leads.tenant_id
        and ur.role = any (array['owner', 'team_manager', 'campaigner', 'sales_person']::public.app_role[])
    )
    or (select public.is_super_admin((select auth.uid())))
  );

-- Tenant members with a lead role (or cross-tenant agency access) update leads.
drop policy if exists "Users can update leads in their tenants" on public.leads;
create policy "Users can update leads in their tenants"
  on public.leads for update
  to authenticated
  using (
    (select public.is_super_admin((select auth.uid())))
    or (
      (
        tenant_id = (select public.get_user_tenant_id((select auth.uid())))
        or public.user_has_cross_tenant_agency_access((select auth.uid()), agency_id)
      )
      and (
        (select public.has_role((select auth.uid()), 'owner'::public.app_role))
        or (select public.has_role((select auth.uid()), 'team_manager'::public.app_role))
        or (select public.has_role((select auth.uid()), 'campaigner'::public.app_role))
        or (select public.has_role((select auth.uid()), 'sales_person'::public.app_role))
      )
    )
  )
  with check (
    (select public.is_super_admin((select auth.uid())))
    or (
      (
        tenant_id = (select public.get_user_tenant_id((select auth.uid())))
        or public.user_has_cross_tenant_agency_access((select auth.uid()), agency_id)
      )
      and (
        (select public.has_role((select auth.uid()), 'owner'::public.app_role))
        or (select public.has_role((select auth.uid()), 'team_manager'::public.app_role))
        or (select public.has_role((select auth.uid()), 'campaigner'::public.app_role))
        or (select public.has_role((select auth.uid()), 'sales_person'::public.app_role))
      )
    )
  );
