-- GitHub agent token out of the browser's reach (security finding from the
-- carmen-app cleanup, aios PR 1836).
--
-- Before: the /github-agent screen wrote the tenant's GitHub personal access
-- token into agent_credentials.encrypted_value as plain text, and read the row
-- back with select *, so every member of the tenant could copy the token (and
-- keep using it after leaving).
--
-- Now:
--   * the token is a Supabase Vault secret, github_agent_token_<tenant id>,
--     encrypted with a key the database does not store;
--   * the screen saves it through save_github_agent_token and never reads it;
--   * github-agent reads it through github_agent_token (service role only);
--   * the browser may read only the row's non-secret columns and may no longer
--     write the table directly;
--   * existing tokens move into Vault, and encrypted_value keeps a marker.
--
-- github-agent must deploy after this migration (the Supabase integration
-- applies migrations first); until it does, the old function reads the marker
-- and GitHub answers 401 for those few minutes.

-- Marker left in encrypted_value (NOT NULL) once the token is in Vault.
create or replace function public.github_agent_token_marker()
returns text
language sql
immutable
set search_path to 'public'
as $$
  select '[vault]'::text
$$;

revoke all on function public.github_agent_token_marker() from public, anon, authenticated;

-- The Vault secret name of a tenant's token: the one place the naming lives.
create or replace function public.github_agent_token_secret_name(p_tenant_id uuid)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select format('github_agent_token_%s', p_tenant_id)
$$;

revoke all on function public.github_agent_token_secret_name(uuid) from public, anon, authenticated;

-- Creates the tenant's Vault secret, or replaces its value.
create or replace function public.store_github_agent_token(p_tenant_id uuid, p_token text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_name text := public.github_agent_token_secret_name(p_tenant_id);
  v_secret_id uuid;
begin
  select s.id into v_secret_id from vault.secrets s where s.name = v_name;
  if v_secret_id is null then
    perform vault.create_secret(p_token, v_name, 'GitHub token of the tenant''s GitHub agent');
  else
    perform vault.update_secret(v_secret_id, p_token);
  end if;
end;
$$;

revoke all on function public.store_github_agent_token(uuid, text) from public, anon, authenticated;

-- The screen's save: a member of the tenant (the same rule as the table's RLS)
-- stores the token in Vault and the repo on the tenant's github_token row.
-- The existing row keeps its name; a tenant without one gets "default".
create or replace function public.save_github_agent_token(
  p_tenant_id uuid,
  p_token text,
  p_repo text
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_row_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.tenant_users tu
    where tu.tenant_id = p_tenant_id and tu.user_id = auth.uid()
  ) then
    raise exception 'not a member of this organization' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_token, '')), '') is null then
    raise exception 'missing token' using errcode = '22023';
  end if;

  perform public.store_github_agent_token(p_tenant_id, btrim(p_token));

  select ac.id into v_row_id
  from public.agent_credentials ac
  where ac.tenant_id = p_tenant_id and ac.credential_type = 'github_token'
  order by ac.created_at
  limit 1;

  if v_row_id is null then
    insert into public.agent_credentials
      (tenant_id, credential_type, credential_name, encrypted_value, metadata, created_by)
    values
      (p_tenant_id, 'github_token', 'default', public.github_agent_token_marker(),
       jsonb_build_object('repo', p_repo), auth.uid());
  else
    update public.agent_credentials
    set encrypted_value = public.github_agent_token_marker(),
        metadata = jsonb_build_object('repo', p_repo),
        updated_at = now()
    where id = v_row_id;
  end if;
end;
$$;

revoke all on function public.save_github_agent_token(uuid, text, text) from public, anon;
grant execute on function public.save_github_agent_token(uuid, text, text) to authenticated;

-- github-agent's read: the tenant's decrypted token, or null.
create or replace function public.github_agent_token(p_tenant_id uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select ds.decrypted_secret
  from vault.decrypted_secrets ds
  where ds.name = public.github_agent_token_secret_name(p_tenant_id)
  limit 1
$$;

revoke all on function public.github_agent_token(uuid) from public, anon, authenticated;
grant execute on function public.github_agent_token(uuid) to service_role;

-- Backfill: every saved token moves into Vault and leaves the marker behind.
do $$
declare
  r record;
begin
  for r in
    select distinct on (ac.tenant_id) ac.tenant_id, ac.encrypted_value
    from public.agent_credentials ac
    where ac.credential_type = 'github_token'
      and nullif(ac.encrypted_value, '') is not null
      and ac.encrypted_value <> public.github_agent_token_marker()
    order by ac.tenant_id, ac.created_at
  loop
    perform public.store_github_agent_token(r.tenant_id, r.encrypted_value);
  end loop;

  update public.agent_credentials
  set encrypted_value = public.github_agent_token_marker()
  where credential_type = 'github_token'
    and encrypted_value <> public.github_agent_token_marker();
end;
$$;

-- The browser reads only the non-secret columns and writes through the RPC.
-- RLS still limits the readable rows to the member's tenants.
revoke all on table public.agent_credentials from anon, authenticated;
grant select (id, tenant_id, credential_type, credential_name, metadata, created_by, created_at, updated_at)
  on table public.agent_credentials to authenticated;

-- Guard: no plain token left, and the browser cannot read encrypted_value.
do $$
begin
  if exists (
    select 1 from public.agent_credentials
    where credential_type = 'github_token'
      and encrypted_value <> public.github_agent_token_marker()
  ) then
    raise exception 'agent_credentials: a GitHub token is still stored in plain text';
  end if;

  if has_column_privilege('authenticated', 'public.agent_credentials', 'encrypted_value', 'select')
     or has_table_privilege('authenticated', 'public.agent_credentials', 'insert')
     or has_table_privilege('authenticated', 'public.agent_credentials', 'update') then
    raise exception 'agent_credentials: authenticated can still read or write the token';
  end if;
end;
$$;
