-- Keeps the summary of a finished conversation when the shared memory is full (aios#2679).
-- carmen-learn-from-session writes it as 'talk.<conversation id>' through team_memory_write, which
-- refused it at the cap, and nothing wrote it again. Now the owner's oldest short summaries make
-- room for it. Every other item stays, and any other write at the cap is refused as before, as is a
-- summary when no short one is left to remove. Calls for one owner now wait for each other.
-- Replaces one function; its grants (service role only), arguments and result do not change.
-- Changes no row, policy or grant. Safe to re-run.

-- Writes or replaces one live item for (tenant_id, user_id), purging expired items and enforcing
-- the cap atomically. The summary of a finished conversation makes its own room at the cap.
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
  v_removed integer;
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

  -- One call of this function at a time per owner, so two talks that end together each find their
  -- own place. claude_project_remember does not take this lock.
  perform pg_advisory_xact_lock(
    hashtextextended('team_memory_write:' || p_tenant_id || ':' || p_user_id, 0)
  );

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

  -- A conversation's summary is written by itself, so nobody is there to free a place for it: the
  -- oldest summaries of the same owner leave instead.
  if v_live >= c_max_items and p_key like 'talk.%' then
    delete from public.carmen_shared_memory
    where tenant_id = p_tenant_id
      and user_id = p_user_id
      and key in (
        select m.key
        from public.carmen_shared_memory m
        where m.tenant_id = p_tenant_id
          and m.user_id = p_user_id
          and m.key <> p_key
          and m.key like 'talk.%'
          -- A summary that holds what the user asked for is 'medium' and stays.
          and m.scope = 'short'
        order by m.updated_at, m.key
        limit v_live - c_max_items + 1
      );
    get diagnostics v_removed = row_count;
    v_live := v_live - v_removed;
  end if;

  -- Raising also undoes the removal above, so a refused write costs nothing.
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
