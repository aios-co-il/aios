-- Microsoft 365 / Outlook connection (AIO-330, phase 1 of AIO-322): one
-- Microsoft account per AIOS user, stored by microsoft-auth.
--
-- microsoft_connections holds the connection's details; its Graph access and
-- refresh tokens live only in Vault, encrypted, as Google's do (AIO-608), so
-- a leaked backup or dump does not expose them. The table has RLS on and no
-- policies, and the token functions are service-role only, so only
-- microsoft-auth (later the Graph functions) touches the tokens, and
-- get_user_microsoft_connection tells the app the address and account type
-- alone. It is keyed by user, as gmail_tokens is: one Microsoft account per
-- AIOS user, whichever tenant they work in; tenant_id records the tenant it
-- was made from, and deleting that tenant deletes the connection.
--
-- account_type is 'work' (Microsoft 365, work/school) or 'personal'
-- (outlook.com); Teams and OneDrive for Business need a work account.
-- last_refresh_error records why a token refresh failed, so the UI can ask
-- the user to reconnect.
--
-- No data changes. An earlier draft of this PR created microsoft_tokens,
-- with plaintext tokens, on its Preview branch; it is dropped here.

drop table if exists public.microsoft_tokens;

create table if not exists public.microsoft_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  expires_at timestamptz not null,
  scopes text not null default '',
  microsoft_email text,
  ms_tenant_id text,
  account_type text not null check (account_type in ('work', 'personal')),
  last_refresh_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.microsoft_connections enable row level security;

revoke all on table public.microsoft_connections from public, anon, authenticated;
grant all on table public.microsoft_connections to service_role;

-- The Vault secret name of one of a user's Microsoft tokens.
create or replace function public.microsoft_token_secret_name(p_kind text, p_user_id uuid)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select format('microsoft_connection_%s_%s', p_kind, p_user_id)
$$;

revoke all on function public.microsoft_token_secret_name(text, uuid) from public, anon, authenticated;

-- Creates or replaces one Microsoft token in Vault.
create or replace function public.store_microsoft_token_in_vault(p_user_id uuid, p_kind text, p_token text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_name text := public.microsoft_token_secret_name(p_kind, p_user_id);
  v_secret_id uuid;
begin
  select s.id into v_secret_id from vault.secrets s where s.name = v_name;
  if v_secret_id is null then
    perform vault.create_secret(p_token, v_name, 'Microsoft Graph token of a microsoft_connections row (AIO-330)');
  else
    perform vault.update_secret(v_secret_id, p_token);
  end if;
end;
$$;

revoke all on function public.store_microsoft_token_in_vault(uuid, text, text) from public, anon, authenticated;

-- One call stores the connection and both tokens, so a connect never leaves a
-- row without its tokens or tokens without their row.
create or replace function public.store_microsoft_connection(
  p_user_id uuid,
  p_tenant_id uuid,
  p_access_token text,
  p_refresh_token text,
  p_expires_at timestamptz,
  p_scopes text,
  p_microsoft_email text,
  p_ms_tenant_id text,
  p_account_type text
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if nullif(p_access_token, '') is null or nullif(p_refresh_token, '') is null then
    raise exception 'store_microsoft_connection: both tokens are required';
  end if;

  insert into public.microsoft_connections
    (user_id, tenant_id, expires_at, scopes, microsoft_email, ms_tenant_id, account_type, last_refresh_error, updated_at)
  values
    (p_user_id, p_tenant_id, p_expires_at, coalesce(p_scopes, ''), nullif(p_microsoft_email, ''), nullif(p_ms_tenant_id, ''), p_account_type, null, now())
  on conflict (user_id) do update
    set tenant_id = excluded.tenant_id,
        expires_at = excluded.expires_at,
        scopes = excluded.scopes,
        microsoft_email = excluded.microsoft_email,
        ms_tenant_id = excluded.ms_tenant_id,
        account_type = excluded.account_type,
        last_refresh_error = null,
        updated_at = excluded.updated_at;

  perform public.store_microsoft_token_in_vault(p_user_id, 'access', p_access_token);
  perform public.store_microsoft_token_in_vault(p_user_id, 'refresh', p_refresh_token);
end;
$$;

revoke all on function public.store_microsoft_connection(uuid, uuid, text, text, timestamptz, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.store_microsoft_connection(uuid, uuid, text, text, timestamptz, text, text, text, text)
  to service_role;

-- A user's decrypted tokens, for the Graph functions of the next phases (AIO-322).
create or replace function public.microsoft_connection_tokens(p_user_id uuid)
returns table (access_token text, refresh_token text, expires_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $$
  select
    (select d.decrypted_secret from vault.decrypted_secrets d
     where d.name = public.microsoft_token_secret_name('access', c.user_id)),
    (select d.decrypted_secret from vault.decrypted_secrets d
     where d.name = public.microsoft_token_secret_name('refresh', c.user_id)),
    c.expires_at
  from public.microsoft_connections c
  where c.user_id = p_user_id
$$;

revoke all on function public.microsoft_connection_tokens(uuid) from public, anon, authenticated;
grant execute on function public.microsoft_connection_tokens(uuid) to service_role;

-- Deletes a connection's tokens from Vault when its row goes (disconnect, user deleted).
create or replace function public.delete_microsoft_tokens_from_vault()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  delete from vault.secrets
  where name in (
    public.microsoft_token_secret_name('access', old.user_id),
    public.microsoft_token_secret_name('refresh', old.user_id)
  );

  return null;
end;
$$;

revoke all on function public.delete_microsoft_tokens_from_vault() from public, anon, authenticated;

drop trigger if exists delete_microsoft_tokens_from_vault on public.microsoft_connections;
create trigger delete_microsoft_tokens_from_vault
  after delete on public.microsoft_connections
  for each row
  execute function public.delete_microsoft_tokens_from_vault();

-- The caller's own connection: address, account type and whether to reconnect; never the tokens.
create or replace function public.get_user_microsoft_connection()
returns table (microsoft_email text, account_type text, needs_reconnect boolean)
language sql
stable
security definer
set search_path to 'public'
as $$
  select c.microsoft_email, c.account_type, c.last_refresh_error is not null
  from public.microsoft_connections c
  where c.user_id = (select auth.uid())
$$;

revoke all on function public.get_user_microsoft_connection() from public, anon, authenticated;
grant execute on function public.get_user_microsoft_connection() to authenticated;

do $$
begin
  if exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = 'microsoft_connections') then
    raise exception 'microsoft_connections: has a policy; it must stay service-role only';
  end if;

  if has_table_privilege('anon', 'public.microsoft_connections', 'select')
     or has_table_privilege('authenticated', 'public.microsoft_connections', 'select') then
    raise exception 'microsoft_connections: a browser role can read it';
  end if;

  if has_function_privilege('authenticated', 'public.microsoft_connection_tokens(uuid)', 'execute')
     or has_function_privilege('anon', 'public.microsoft_connection_tokens(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.store_microsoft_connection(uuid, uuid, text, text, timestamptz, text, text, text, text)', 'execute') then
    raise exception 'microsoft_connections: a browser role can read or write the tokens';
  end if;
end;
$$;
