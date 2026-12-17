-- Restrict agent_tools writes to tenant admins; reads stay as before (F1).

drop policy if exists agent_tools_write on public.agent_tools;

drop policy if exists agent_tools_insert on public.agent_tools;
create policy agent_tools_insert on public.agent_tools
  for insert to authenticated
  with check (
    tenant_id is not null
    and tenant_id = public.get_user_tenant_id((select auth.uid()))
    and (
      public.is_super_admin((select auth.uid()))
      or public.has_role((select auth.uid()), 'owner'::public.app_role)
      or public.has_role((select auth.uid()), 'team_manager'::public.app_role)
      or public.has_role((select auth.uid()), 'super_admin'::public.app_role)
    )
  );

drop policy if exists agent_tools_update on public.agent_tools;
create policy agent_tools_update on public.agent_tools
  for update to authenticated
  using (
    tenant_id is not null
    and tenant_id = public.get_user_tenant_id((select auth.uid()))
    and (
      public.is_super_admin((select auth.uid()))
      or public.has_role((select auth.uid()), 'owner'::public.app_role)
      or public.has_role((select auth.uid()), 'team_manager'::public.app_role)
      or public.has_role((select auth.uid()), 'super_admin'::public.app_role)
    )
  )
  with check (
    tenant_id is not null
    and tenant_id = public.get_user_tenant_id((select auth.uid()))
    and (
      public.is_super_admin((select auth.uid()))
      or public.has_role((select auth.uid()), 'owner'::public.app_role)
      or public.has_role((select auth.uid()), 'team_manager'::public.app_role)
      or public.has_role((select auth.uid()), 'super_admin'::public.app_role)
    )
  );

drop policy if exists agent_tools_delete on public.agent_tools;
create policy agent_tools_delete on public.agent_tools
  for delete to authenticated
  using (
    tenant_id is not null
    and tenant_id = public.get_user_tenant_id((select auth.uid()))
    and (
      public.is_super_admin((select auth.uid()))
      or public.has_role((select auth.uid()), 'owner'::public.app_role)
      or public.has_role((select auth.uid()), 'team_manager'::public.app_role)
      or public.has_role((select auth.uid()), 'super_admin'::public.app_role)
    )
  );