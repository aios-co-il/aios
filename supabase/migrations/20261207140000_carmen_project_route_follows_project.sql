-- aios#1624: a project route follows its Claude project, not one coordinator session.
-- claude.ai replaces a project's coordinator session every few hours, and the route's
-- cloud_session_id then names an archived session that no message reaches. No API lists a
-- project's live coordinator, so the coordinator reports itself: on its first turn it calls
-- claude_project_follow(<its project id>, <its own session id>) from the Supabase connector, the
-- way projects already call claude_project_reply, and every route of that project moves to it.
--
-- carmen_project_routes.claude_project_id: the project (chan_…) the route belongs to; set in
-- Carmen's settings. Null keeps today's behaviour: only the stored session id is used.
-- Service role only. Changes no existing row. Safe to re-run.

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS claude_project_id text;

ALTER TABLE public.carmen_project_routes
  DROP CONSTRAINT IF EXISTS carmen_project_routes_project_chk;
ALTER TABLE public.carmen_project_routes
  ADD CONSTRAINT carmen_project_routes_project_chk
  CHECK (claude_project_id IS NULL OR claude_project_id ~ '^chan_[A-Za-z0-9]+$');

COMMENT ON COLUMN public.carmen_project_routes.claude_project_id IS
  'The Claude project (chan_…) whose live coordinator takes this route over through claude_project_follow.';

CREATE INDEX IF NOT EXISTS carmen_project_routes_project_idx
  ON public.carmen_project_routes (claude_project_id)
  WHERE claude_project_id IS NOT NULL;

-- Points every route of the project at the calling coordinator's session.
CREATE OR REPLACE FUNCTION public.claude_project_follow(p_project_id text, p_session_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_session text := regexp_replace(coalesce(p_session_id, ''), '^cse_', 'session_');
  v_routes integer;
  v_moved integer;
begin
  if coalesce(p_project_id, '') !~ '^chan_[A-Za-z0-9]+$' then
    raise exception 'claude_project_follow: % is not a project id', p_project_id;
  end if;
  if v_session !~ '^session_[A-Za-z0-9]+$' then
    raise exception 'claude_project_follow: % is not a cloud session id', p_session_id;
  end if;

  select count(*) into v_routes
  from public.carmen_project_routes where claude_project_id = p_project_id;

  update public.carmen_project_routes
  set cloud_session_id = v_session
  where claude_project_id = p_project_id
    and cloud_session_id is distinct from v_session;
  get diagnostics v_moved = row_count;

  return jsonb_build_object(
    'project_id', p_project_id,
    'session_id', v_session,
    'routes', v_routes,
    'moved', v_moved
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_follow(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_follow(text, text) TO service_role;
