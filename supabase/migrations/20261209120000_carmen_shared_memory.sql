-- aios#1710: memory a user's Claude projects (Lilo, the PA) share with Carmen, so Carmen answers
-- from it instead of sending every question back to the project. Each item belongs to one user
-- in one org and has a horizon: short (a live picture, kept 36 hours), medium (active work and
-- recent decisions, 30 days) or long (lasting preferences, people and rules, no expiry).
-- A project writes through claude_project_remember / claude_project_forget with its own project
-- id (chan_…), as it already calls claude_project_follow; the route of that project names the
-- org and the user. Carmen reads the owner's live items with the service role on the owner's
-- own private turns. The owner can read and delete their items; nobody else sees them.
-- Changes no existing row. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.carmen_shared_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- The only user whose Carmen turns read this item: the route's owner.
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- short | medium | long; decides expires_at.
  scope text NOT NULL,
  -- A subject the project picks, such as 'today.calendar' or 'prefs.whatsapp-format'.
  key text NOT NULL,
  content text NOT NULL,
  -- The route label of the project that wrote it ("לילו"), shown to Carmen.
  source_label text NOT NULL,
  source_route_id uuid REFERENCES public.carmen_project_routes(id) ON DELETE SET NULL,
  -- Null keeps the item until the project forgets it.
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT carmen_shared_memory_scope_chk CHECK (scope IN ('short', 'medium', 'long')),
  CONSTRAINT carmen_shared_memory_key_chk CHECK (key ~ '^[a-z0-9_./-]{1,64}$'),
  CONSTRAINT carmen_shared_memory_content_chk
    CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000)
);

COMMENT ON TABLE public.carmen_shared_memory IS
  'Memory a user''s Claude projects share with Carmen (aios#1710); written by claude_project_remember, read by Carmen on the owner''s private turns.';

-- One item per subject per user per org.
CREATE UNIQUE INDEX IF NOT EXISTS carmen_shared_memory_key_uq
  ON public.carmen_shared_memory (tenant_id, user_id, key);

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_carmen_shared_memory_updated_at ON public.carmen_shared_memory;
CREATE TRIGGER trg_carmen_shared_memory_updated_at
  BEFORE UPDATE ON public.carmen_shared_memory
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.carmen_shared_memory ENABLE ROW LEVEL SECURITY;

-- The owner reads their own items in an org they belong to.
DROP POLICY IF EXISTS carmen_shared_memory_owner_read ON public.carmen_shared_memory;
CREATE POLICY carmen_shared_memory_owner_read
  ON public.carmen_shared_memory
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND public.user_is_tenant_member(tenant_id)
  );

-- The owner deletes their own items in an org they belong to.
DROP POLICY IF EXISTS carmen_shared_memory_owner_delete ON public.carmen_shared_memory;
CREATE POLICY carmen_shared_memory_owner_delete
  ON public.carmen_shared_memory
  FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND public.user_is_tenant_member(tenant_id)
  );

REVOKE ALL ON TABLE public.carmen_shared_memory FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.carmen_shared_memory TO authenticated;
GRANT ALL ON public.carmen_shared_memory TO service_role;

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
  -- A user keeps at most this many live items, so Carmen's prompt stays short.
  c_max_items constant integer := 60;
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
  where r.claude_project_id = p_project_id and r.active
  group by r.id, r.label
  having count(*) >= c_max_items
  limit 1;
  if v_full is not null then
    raise exception 'claude_project_remember: % already has % items; forget some first',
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

REVOKE ALL ON FUNCTION public.claude_project_remember(text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_remember(text, text, text, text) TO service_role;

-- Deletes one item from the owners of the project's routes.
CREATE OR REPLACE FUNCTION public.claude_project_forget(p_project_id text, p_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_deleted integer;
begin
  if coalesce(p_project_id, '') !~ '^chan_[A-Za-z0-9]+$' then
    raise exception 'claude_project_forget: % is not a project id', p_project_id;
  end if;

  delete from public.carmen_shared_memory m
  using public.carmen_project_routes r
  where r.claude_project_id = p_project_id
    and m.tenant_id = r.tenant_id
    and m.user_id = r.owner_user_id
    and m.key = p_key;
  get diagnostics v_deleted = row_count;

  return jsonb_build_object('deleted', v_deleted, 'key', p_key);
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_forget(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_forget(text, text) TO service_role;

-- Lists the live items Carmen holds for the owners of the project's routes, newest first.
CREATE OR REPLACE FUNCTION public.claude_project_memory(p_project_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if coalesce(p_project_id, '') !~ '^chan_[A-Za-z0-9]+$' then
    raise exception 'claude_project_memory: % is not a project id', p_project_id;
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
    from public.carmen_shared_memory m
    join (
      select distinct tenant_id, owner_user_id
      from public.carmen_project_routes
      where claude_project_id = p_project_id
    ) r on r.tenant_id = m.tenant_id and r.owner_user_id = m.user_id
    where m.expires_at is null or m.expires_at > now()
  ), '[]'::jsonb);
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_memory(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_memory(text) TO service_role;
