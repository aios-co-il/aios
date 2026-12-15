-- aios#1624: a message to a project whose coordinator session was replaced is kept, not lost.
-- claude.ai replaces a project's coordinator every few hours and no API names the new one, so
-- the route keeps naming an archived session until the new coordinator calls
-- claude_project_follow / claude_project_attach (or someone edits the route in settings).
--
-- carmen_project_requests: status gains 'parked' and parked_prompt holds the prompt the worker
-- could not send. carmen_project_routes.session_failed_at records when the route's session last
-- refused a message (the edge function alerts the owner at most once per failure spell).
-- When a route's cloud_session_id changes, trg_carmen_project_routes_redeliver clears
-- session_failed_at and queues every request parked on the route in the last 24 hours into the
-- new session (claude_session_messages, via 'project'), then marks them sent.
--
-- Triggers fired: trg_carmen_project_routes_updated_at, and the new
-- trg_carmen_project_routes_session_moved (BEFORE) / trg_carmen_project_routes_redeliver
-- (AFTER), on each UPDATE OF cloud_session_id. Service role only. Changes no existing row.
-- Safe to re-run.

ALTER TABLE public.carmen_project_requests
  ADD COLUMN IF NOT EXISTS parked_prompt text;

ALTER TABLE public.carmen_project_requests
  DROP CONSTRAINT IF EXISTS carmen_project_requests_status_check;
ALTER TABLE public.carmen_project_requests
  ADD CONSTRAINT carmen_project_requests_status_check
  CHECK (status IN ('queued', 'sent', 'failed', 'parked'));

COMMENT ON COLUMN public.carmen_project_requests.parked_prompt IS
  'The prompt of a parked request, sent when the route moves to a live session; cleared then.';

CREATE INDEX IF NOT EXISTS carmen_project_requests_parked_idx
  ON public.carmen_project_requests (route_id, created_at)
  WHERE status = 'parked';

ALTER TABLE public.carmen_project_routes
  ADD COLUMN IF NOT EXISTS session_failed_at timestamptz;

COMMENT ON COLUMN public.carmen_project_routes.session_failed_at IS
  'When the route''s session last refused a message; null once the route moves to another session.';

-- A moved route is healthy again until its new session refuses a message.
CREATE OR REPLACE FUNCTION public.carmen_project_routes_session_moved()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if new.cloud_session_id is distinct from old.cloud_session_id then
    new.session_failed_at := null;
  end if;
  return new;
end;
$function$;

DROP TRIGGER IF EXISTS trg_carmen_project_routes_session_moved ON public.carmen_project_routes;
CREATE TRIGGER trg_carmen_project_routes_session_moved
  BEFORE UPDATE OF cloud_session_id ON public.carmen_project_routes
  FOR EACH ROW EXECUTE FUNCTION public.carmen_project_routes_session_moved();

-- Queues the route's recent parked requests into its new session and marks them sent.
CREATE OR REPLACE FUNCTION public.carmen_project_routes_redeliver()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_queued integer;
begin
  if TG_OP <> 'UPDATE'
     or new.cloud_session_id is not distinct from old.cloud_session_id then
    return null;
  end if;

  insert into public.claude_session_messages
    (tenant_id, conversation_id, cloud_session_id, via, status, prompt)
  select request.tenant_id, request.conversation_id, new.cloud_session_id, 'project', 'queued',
         request.parked_prompt
    from public.carmen_project_requests as request
   where request.route_id = new.id
     and request.tenant_id = new.tenant_id
     and request.status = 'parked'
     and request.parked_prompt is not null
     and request.created_at > now() - interval '24 hours'
   order by request.created_at;
  get diagnostics v_queued = row_count;

  if v_queued = 0 then
    raise notice 'carmen_project_routes_redeliver: no parked request on route %', new.id;
    return null;
  end if;

  update public.carmen_project_requests as request
     set status = 'sent',
         error = 'parked; sent after the route moved to ' || new.cloud_session_id,
         parked_prompt = null
   where request.route_id = new.id
     and request.tenant_id = new.tenant_id
     and request.status = 'parked'
     and request.parked_prompt is not null
     and request.created_at > now() - interval '24 hours';

  return null;
end;
$function$;

REVOKE ALL ON FUNCTION public.carmen_project_routes_redeliver() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_project_routes_session_moved() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_carmen_project_routes_redeliver ON public.carmen_project_routes;
CREATE TRIGGER trg_carmen_project_routes_redeliver
  AFTER UPDATE OF cloud_session_id ON public.carmen_project_routes
  FOR EACH ROW EXECUTE FUNCTION public.carmen_project_routes_redeliver();

-- Parks a request the worker could not send and marks its route's session as failed. Returns
-- true when the route was healthy (or last failed over 30 minutes ago): the owner is alerted.
CREATE OR REPLACE FUNCTION public.carmen_project_park_request(
  p_tenant_id uuid,
  p_request_id uuid,
  p_prompt text,
  p_error text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_route uuid;
  v_failed_at timestamptz;
begin
  update public.carmen_project_requests
     set status = 'parked',
         parked_prompt = p_prompt,
         error = p_error
   where id = p_request_id
     and tenant_id = p_tenant_id
  returning route_id into v_route;
  if v_route is null then
    raise exception 'carmen_project_park_request: request % not found', p_request_id;
  end if;

  select route.session_failed_at into v_failed_at
    from public.carmen_project_routes as route
   where route.id = v_route
     and route.tenant_id = p_tenant_id
     for update;

  update public.carmen_project_routes as route
     set session_failed_at = now()
   where route.id = v_route
     and route.tenant_id = p_tenant_id;

  return v_failed_at is null or v_failed_at < now() - interval '30 minutes';
end;
$function$;

REVOKE ALL ON FUNCTION public.carmen_project_park_request(uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_project_park_request(uuid, uuid, text, text)
  TO service_role;
