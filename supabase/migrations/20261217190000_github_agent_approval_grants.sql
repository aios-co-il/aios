-- github-agent QA (N8, N9, N11): browsers never write agent_action_log; only tenant
-- owners (and super admins acting in the tenant) read the approval queue; anon
-- cannot execute SECURITY DEFINER role helpers.

-- agent_action_log: SELECT stays for run history; writes are service-role only.
revoke all on table public.agent_action_log from public;
revoke all on table public.agent_action_log from anon;
revoke insert, update, delete, truncate, references, trigger
  on table public.agent_action_log from authenticated;

grant select on table public.agent_action_log to authenticated;
grant all on table public.agent_action_log to service_role;

-- agent_approval_queue: members no longer read every pending row (approvals UI is owner-level).
drop policy if exists agent_approval_queue_select on public.agent_approval_queue;

create policy agent_approval_queue_select on public.agent_approval_queue
  for select to authenticated
  using (public.carmen_manager_is_owner(tenant_id));

-- Idempotent: anon must not call is_super_admin (20261217140000 should already enforce this).
revoke execute on function public.is_super_admin(uuid) from public, anon;
grant execute on function public.is_super_admin(uuid) to authenticated, service_role;