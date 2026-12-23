-- One shared list of open work in carmen_shared_memory (no new table): an agent that starts or
-- leaves something waiting saves it under 'open.<subject>' with the existing write functions,
-- and the agent that finishes it calls one of the functions below. The open item goes and a
-- short 'done.<subject>' item (36 hours) takes its place, so every agent, in chat and in voice,
-- sees that it was finished. Adds functions only: no existing row, policy or grant changes.
-- Safe to re-run.

-- Replaces one live item of an owner with its outcome; internal to the two callers below.
CREATE OR REPLACE FUNCTION public.carmen_shared_memory_finish(
  p_tenant_id uuid,
  p_user_id uuid,
  p_key text,
  p_outcome text,
  p_source_label text,
  p_source_route_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  -- 'open.x', 'done.x' and 'x' name the same subject.
  v_subject text := regexp_replace(coalesce(p_key, ''), '^(open|done)\.', '');
  v_closed integer;
begin
  if p_tenant_id is null or p_user_id is null then
    raise exception 'shared memory finish: tenant_id and user_id are required';
  end if;
  -- 59 characters leave room for the 'done.' prefix within the table's 64.
  if v_subject !~ '^[a-z0-9_./-]{1,59}$' then
    raise exception 'shared memory finish: subject % must be 1-59 of a-z 0-9 _ . / -', v_subject;
  end if;
  if char_length(btrim(coalesce(p_outcome, ''))) not between 1 and 1000 then
    raise exception 'shared memory finish: outcome must be 1-1000 characters';
  end if;

  delete from public.carmen_shared_memory
  where tenant_id = p_tenant_id
    and user_id = p_user_id
    and key = 'open.' || v_subject;
  get diagnostics v_closed = row_count;

  -- Outside the 60-item cap on purpose: a finished item must always be recordable, and it
  -- expires within 36 hours.
  insert into public.carmen_shared_memory
    (tenant_id, user_id, scope, key, content, source_label, source_route_id, expires_at)
  values
    (p_tenant_id, p_user_id, 'short', 'done.' || v_subject, btrim(p_outcome), p_source_label,
     p_source_route_id, now() + interval '36 hours')
  on conflict (tenant_id, user_id, key) do update
  set scope = excluded.scope,
      content = excluded.content,
      source_label = excluded.source_label,
      source_route_id = excluded.source_route_id,
      expires_at = excluded.expires_at;

  return jsonb_build_object('key', 'done.' || v_subject, 'closed_open_item', v_closed > 0);
end;
$function$;

-- Only the two definer functions below run it.
REVOKE ALL ON FUNCTION public.carmen_shared_memory_finish(uuid, uuid, text, text, text, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- Finishes an item for a trusted (tenant, user), as the AIOS MCP server calls it.
CREATE OR REPLACE FUNCTION public.team_memory_finish(
  p_tenant_id uuid,
  p_user_id uuid,
  p_key text,
  p_outcome text,
  p_source_label text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if not exists (
    select 1 from public.tenant_users tu
    where tu.tenant_id = p_tenant_id and tu.user_id = p_user_id
  ) then
    raise exception 'team_memory_finish: user is not a member of the tenant';
  end if;
  if p_source_label is null
    or p_source_label not in ('lilo', 'cto', 'automator', 'marketing', 'cursor') then
    raise exception 'team_memory_finish: invalid source tag %', p_source_label;
  end if;

  return public.carmen_shared_memory_finish(
    p_tenant_id, p_user_id, p_key, p_outcome, p_source_label, null
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.team_memory_finish(uuid, uuid, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_memory_finish(uuid, uuid, text, text, text)
  TO service_role;

-- Finishes an item for the owners of a Claude project's active routes, like claude_project_remember.
CREATE OR REPLACE FUNCTION public.claude_project_finish(
  p_project_id text,
  p_key text,
  p_outcome text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_result jsonb;
begin
  if coalesce(p_project_id, '') !~ '^chan_[A-Za-z0-9]+$' then
    raise exception 'claude_project_finish: % is not a project id', p_project_id;
  end if;

  select jsonb_agg(public.carmen_shared_memory_finish(
    r.tenant_id, r.owner_user_id, p_key, p_outcome, r.label, r.id
  )) into v_result
  from (
    -- One call per owner, even when the project has two routes for the same user.
    select distinct on (tenant_id, owner_user_id) id, tenant_id, owner_user_id, label
    from public.carmen_project_routes
    where claude_project_id = p_project_id and active
    order by tenant_id, owner_user_id, created_at
  ) r;

  if v_result is null then
    raise exception 'claude_project_finish: no active route has project %', p_project_id;
  end if;

  return v_result;
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_finish(text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_finish(text, text, text) TO service_role;
