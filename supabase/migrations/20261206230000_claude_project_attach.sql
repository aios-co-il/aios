-- aios#1624: a project route follows its project, not one session. A project's coordinator
-- session can be replaced; the new one takes the route over by calling
-- claude_project_attach(<route id>, <its own session id>) from the Supabase connector, the way
-- projects already call claude_project_reply. The route id reaches the project in every request.
-- Service role only. Changes no existing row. Safe to re-run.

-- Points the route at the calling project's live coordinator session.
CREATE OR REPLACE FUNCTION public.claude_project_attach(p_route_id uuid, p_session_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_label text;
  v_previous text;
begin
  if coalesce(p_session_id, '') !~ '^session_[A-Za-z0-9]+$' then
    raise exception 'claude_project_attach: % is not a cloud session id', p_session_id;
  end if;

  select label, cloud_session_id into v_label, v_previous
  from public.carmen_project_routes where id = p_route_id
  for update;
  if v_label is null then
    raise exception 'claude_project_attach: route % not found', p_route_id;
  end if;

  update public.carmen_project_routes
  set cloud_session_id = p_session_id
  where id = p_route_id;

  return jsonb_build_object(
    'route_id', p_route_id,
    'label', v_label,
    'previous_session_id', v_previous,
    'session_id', p_session_id
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_attach(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_attach(uuid, text) TO service_role;
