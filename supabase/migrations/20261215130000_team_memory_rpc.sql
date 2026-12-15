-- Thin service-role RPC wrappers on carmen_shared_memory for MCP callers (carmen-tools-mcp)
-- that identify an owner by trusted (tenant_id, user_id) rather than a chan_ project route.
-- Keeps the single source of truth for expiry (36h / 30d / none), the 60-item cap, and atomic
-- expired-item cleanup in SQL alongside claude_project_remember / claude_project_memory.
-- Changes no existing row. Safe to re-run.

-- Writes or replaces one live item for (tenant_id, user_id), purging expired items and enforcing the 60-item cap atomically.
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
  c_max_items constant integer := 60;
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
    and (expires_at is null or expires_at > now());

  if v_live >= c_max_items then
    raise exception 'team_memory_write: owner already has % items; forget some first', c_max_items;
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

REVOKE ALL ON FUNCTION public.team_memory_write(uuid, uuid, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_memory_write(uuid, uuid, text, text, text, text)
  TO service_role;

-- Lists live shared memory items for (tenant_id, user_id), newest first, optionally filtered by scope or key.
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
      order by updated_at desc
      limit 60
    ) m
  ), '[]'::jsonb);
end;
$function$;

REVOKE ALL ON FUNCTION public.team_memory_read(uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_memory_read(uuid, uuid, text, text)
  TO service_role;
