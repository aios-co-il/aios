-- A moved route could send a parked message twice. project-reply-watchdog now takes parked
-- messages too (status parked -> sent, then the send), and carmen_project_routes_redeliver read
-- the parked rows in one statement and updated them in the next: a message the watchdog took in
-- between was queued by both. The trigger now locks the rows it queues, in the same statement,
-- and skips one the watchdog holds; if that send is refused, the watchdog's next run uses the
-- new session.
--
-- Trigger, conditions, 24-hour window and grants are unchanged. Changes no row. Safe to re-run.
create or replace function public.carmen_project_routes_redeliver()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_queued integer;
begin
  if TG_OP <> 'UPDATE'
     or new.cloud_session_id is not distinct from old.cloud_session_id then
    return null;
  end if;

  with taken as materialized (
    select request.id, request.tenant_id, request.conversation_id, request.parked_prompt,
           request.created_at
      from public.carmen_project_requests as request
     where request.route_id = new.id
       and request.tenant_id = new.tenant_id
       and request.status = 'parked'
       and request.parked_prompt is not null
       and request.created_at > now() - interval '24 hours'
     order by request.created_at
       for update skip locked
  ), queued as (
    insert into public.claude_session_messages
      (tenant_id, conversation_id, cloud_session_id, via, status, prompt)
    select taken.tenant_id, taken.conversation_id, new.cloud_session_id, 'project', 'queued',
           taken.parked_prompt
      from taken
     order by taken.created_at
  )
  update public.carmen_project_requests as request
     set status = 'sent',
         error = 'parked; sent after the route moved to ' || new.cloud_session_id,
         parked_prompt = null
    from taken
   where request.id = taken.id
     and request.tenant_id = taken.tenant_id;
  get diagnostics v_queued = row_count;

  if v_queued = 0 then
    raise notice 'carmen_project_routes_redeliver: no parked request on route %', new.id;
  end if;

  return null;
end;
$function$;

revoke all on function public.carmen_project_routes_redeliver() from public, anon, authenticated;
