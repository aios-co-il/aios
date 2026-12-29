-- Raises the shared memory cap (carmen_shared_memory) from 60 to 200 live items per user per org:
-- open follow-ups of all the user's agents now live there and filled it, so new ones were refused.
-- The cap has one home, carmen_shared_memory_max_items(). Items finished in the last 36 hours no
-- longer count against it, and a read returns every live item, since a cut-off read would drop the
-- oldest ones, which are mostly lasting rules. What a prompt shows of them is limited in the edge
-- functions, not here. Changes no row, policy or grant of an existing object. Safe to re-run.

-- How many live items one user may keep in one org.
CREATE OR REPLACE FUNCTION public.carmen_shared_memory_max_items()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $function$ select 200 $function$;

-- Only the definer functions below run it.
REVOKE ALL ON FUNCTION public.carmen_shared_memory_max_items()
  FROM PUBLIC, anon, authenticated, service_role;

-- Saves one item for the owner of each route of the project; the same key replaces it.
CREATE OR REPLACE FUNCTION public.claude_project_remember(
  p_project_id text,
  p_scope text,
  p_key text,
  p_content text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  c_max_items constant integer := public.carmen_shared_memory_max_items();
  v_expires timestamptz;
  v_full text;
  v_saved integer;
begin
  if coalesce(p_project_id, '') !~ '^chan_[A-Za-z0-9]+$' then
    raise exception 'claude_project_remember: % is not a project id', p_project_id;
  end if;
  if p_scope is null or p_scope not in ('short', 'medium', 'long') then
    raise exception 'claude_project_remember: scope must be short, medium or long, got %', p_scope;
  end if;
  if coalesce(p_key, '') !~ '^[a-z0-9_./-]{1,64}$' then
    raise exception 'claude_project_remember: key % must be 1-64 of a-z 0-9 _ . / -', p_key;
  end if;
  if char_length(btrim(coalesce(p_content, ''))) not between 1 and 1000 then
    raise exception 'claude_project_remember: content must be 1-1000 characters';
  end if;

  v_expires := case p_scope
    when 'short' then now() + interval '36 hours'
    when 'medium' then now() + interval '30 days'
    else null
  end;

  -- Expired items of the route owners go first, so they never count against the cap.
  delete from public.carmen_shared_memory m
  using public.carmen_project_routes r
  where r.claude_project_id = p_project_id
    and r.active
    and m.tenant_id = r.tenant_id
    and m.user_id = r.owner_user_id
    and m.expires_at <= now();

  -- A new key for an owner who already holds the cap is refused.
  select r.label into v_full
  from public.carmen_project_routes r
  join public.carmen_shared_memory m
    on m.tenant_id = r.tenant_id and m.user_id = r.owner_user_id and m.key <> p_key
    -- A finished item leaves by itself within 36 hours, so it takes no place.
    and not (m.scope = 'short' and m.key like 'done.%')
  where r.claude_project_id = p_project_id and r.active
  group by r.id, r.label
  having count(*) >= c_max_items
  limit 1;
  if v_full is not null then
    raise exception 'claude_project_remember: % already has % items; finish or forget some first',
      v_full, c_max_items;
  end if;

  insert into public.carmen_shared_memory
    (tenant_id, user_id, scope, key, content, source_label, source_route_id, expires_at)
  -- One row per owner, even when the project has two routes for the same user.
  select distinct on (r.tenant_id, r.owner_user_id)
    r.tenant_id, r.owner_user_id, p_scope, p_key, btrim(p_content), r.label, r.id, v_expires
  from public.carmen_project_routes r
  where r.claude_project_id = p_project_id and r.active
  order by r.tenant_id, r.owner_user_id, r.created_at
  on conflict (tenant_id, user_id, key) do update
  set scope = excluded.scope,
      content = excluded.content,
      source_label = excluded.source_label,
      source_route_id = excluded.source_route_id,
      expires_at = excluded.expires_at;
  get diagnostics v_saved = row_count;

  if v_saved = 0 then
    raise exception 'claude_project_remember: no active route has project %', p_project_id;
  end if;

  return jsonb_build_object('saved', v_saved, 'key', p_key, 'expires_at', v_expires);
end;
$function$;

-- Writes or replaces one live item for (tenant_id, user_id), purging expired items and enforcing
-- the cap atomically.
CREATE OR REPLACE FUNCTION public.team_memory_write(
  p_tenant_id uuid,
  p_user_id uuid,
  p_scope text,
  p_key text,
  p_content text,
  p_source_label text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  c_max_items constant integer := public.carmen_shared_memory_max_items();
  v_expires timestamptz;
  v_live integer;
begin
  if p_tenant_id is null or p_user_id is null then
    raise exception 'team_memory_write: tenant_id and user_id are required';
  end if;
  if not exists (
    select 1 from public.tenant_users tu
    where tu.tenant_id = p_tenant_id and tu.user_id = p_user_id
  ) then
    raise exception 'team_memory_write: user is not a member of the tenant';
  end if;
  if p_scope is null or p_scope not in ('short', 'medium', 'long') then
    raise exception 'team_memory_write: scope must be short, medium or long, got %', p_scope;
  end if;
  if coalesce(p_key, '') !~ '^[a-z0-9_./-]{1,64}$' then
    raise exception 'team_memory_write: key % must be 1-64 of a-z 0-9 _ . / -', p_key;
  end if;
  if char_length(btrim(coalesce(p_content, ''))) not between 1 and 1000 then
    raise exception 'team_memory_write: content must be 1-1000 characters';
  end if;
  if p_source_label is null or p_source_label not in ('lilo', 'cto', 'automator', 'marketing', 'cursor') then
    raise exception 'team_memory_write: invalid source tag %', p_source_label;
  end if;

  v_expires := case p_scope
    when 'short' then now() + interval '36 hours'
    when 'medium' then now() + interval '30 days'
    else null
  end;

  delete from public.carmen_shared_memory
  where tenant_id = p_tenant_id
    and user_id = p_user_id
    and expires_at <= now();

  select count(*) into v_live
  from public.carmen_shared_memory
  where tenant_id = p_tenant_id
    and user_id = p_user_id
    and key <> p_key
    and (expires_at is null or expires_at > now())
    -- A finished item leaves by itself within 36 hours, so it takes no place.
    and not (scope = 'short' and key like 'done.%');

  if v_live >= c_max_items then
    raise exception 'team_memory_write: owner already has % items; finish or forget some first', c_max_items;
  end if;

  insert into public.carmen_shared_memory
    (tenant_id, user_id, scope, key, content, source_label, source_route_id, expires_at)
  values
    (p_tenant_id, p_user_id, p_scope, p_key, btrim(p_content), p_source_label, null, v_expires)
  on conflict (tenant_id, user_id, key) do update
  set scope = excluded.scope,
      content = excluded.content,
      source_label = excluded.source_label,
      source_route_id = null,
      expires_at = excluded.expires_at;

  return jsonb_build_object(
    'saved', true,
    'scope', p_scope,
    'key', p_key,
    'source', p_source_label,
    'expires_at', v_expires
  );
end;
$function$;

-- Lists every live shared memory item for (tenant_id, user_id), newest first, optionally filtered
-- by scope or key.
CREATE OR REPLACE FUNCTION public.team_memory_read(
  p_tenant_id uuid,
  p_user_id uuid,
  p_scope text DEFAULT NULL,
  p_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if p_tenant_id is null or p_user_id is null then
    raise exception 'team_memory_read: tenant_id and user_id are required';
  end if;
  if not exists (
    select 1 from public.tenant_users tu
    where tu.tenant_id = p_tenant_id and tu.user_id = p_user_id
  ) then
    raise exception 'team_memory_read: user is not a member of the tenant';
  end if;
  if p_scope is not null and p_scope not in ('short', 'medium', 'long') then
    raise exception 'team_memory_read: scope must be short, medium or long, got %', p_scope;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'scope', m.scope,
      'key', m.key,
      'content', m.content,
      'source', m.source_label,
      'updated_at', m.updated_at,
      'expires_at', m.expires_at
    ) order by m.updated_at desc)
    from (
      select scope, key, content, source_label, updated_at, expires_at
      from public.carmen_shared_memory
      where tenant_id = p_tenant_id
        and user_id = p_user_id
        and (expires_at is null or expires_at > now())
        and (p_scope is null or scope = p_scope)
        and (p_key is null or key = p_key)
    ) m
  ), '[]'::jsonb);
end;
$function$;
