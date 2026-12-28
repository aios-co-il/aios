-- A burst of messages to one Claude session was partly dropped: the worker sends one message
-- at a time (about 4 s each), and a sender gave up on a message no worker had claimed within 8 s,
-- as if the worker were down. A sender now waits while the worker is busy, up to 2 minutes
-- (_shared/agent-channel/claude-session.ts).
--
-- 1. claude_session_worker_busy(): tells a waiting sender whether a worker is at work.
-- 2. claim_claude_session_message: a queued message is cancelled after 150 s, not 60 s, so the
--    claim never drops one whose sender still waits. The rest of the function is unchanged.
-- 3. Data fix: closes the two requests parked by this bug on 2026-12-28, whose content the
--    project already handled. Left parked, they would be sent again when the route's session
--    moves (trg_carmen_project_routes_redeliver). Fires no trigger; other databases match no row.
--
-- Service role only, as before. Safe to re-run.

-- True while a worker sends a message, or reported a verdict in the last 8 seconds. A worker's own
-- send ends within 15 s, so a claim older than 20 s is a dead worker's, not a busy one's. One
-- worker serves every organization's queue, so this reads all of it and returns only yes or no.
create or replace function public.claude_session_worker_busy()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
      from public.claude_session_messages as message
     where message.worker is not null
       and message.created_at > now() - interval '10 minutes'
       and (
         (message.status = 'sending' and message.claimed_at > now() - interval '20 seconds')
         or (
           message.status in ('sent', 'failed')
           and message.finished_at > now() - interval '8 seconds'
         )
       )
  );
$$;

revoke all on function public.claude_session_worker_busy() from public, anon, authenticated;
grant execute on function public.claude_session_worker_busy() to service_role;

-- Claims the oldest queued message whose session has none still being sent (see
-- 20261117130000_claude_session_messages.sql). Only the default age changes.
create or replace function public.claim_claude_session_message(
  p_worker text default null,
  p_max_age_seconds integer default 150
)
returns setof public.claude_session_messages
language plpgsql
security invoker
set search_path = public
as $$
begin
  if coalesce(current_setting('request.jwt.claims', true)::jsonb->>'role', '') <> 'service_role'
     and current_user not in ('postgres', 'service_role') then
    raise exception 'claim_claude_session_message: service role only' using errcode = '42501';
  end if;

  -- One claim at a time: two workers must not both find a session free and take a row each.
  perform pg_advisory_xact_lock(hashtext('public.claim_claude_session_message'));

  update public.claude_session_messages as stale
     set status = 'cancelled',
         prompt = null,
         error = 'not claimed in time',
         finished_at = now()
   where stale.status = 'queued'
     and stale.created_at < now() - make_interval(secs => greatest(p_max_age_seconds, 1));

  update public.claude_session_messages as abandoned
     set status = 'failed',
         prompt = null,
         error = 'no verdict from the worker',
         finished_at = now()
   where abandoned.status = 'sending'
     and abandoned.claimed_at < now() - interval '2 minutes';

  return query
  update public.claude_session_messages as message
     set status = 'sending',
         worker = p_worker,
         claimed_at = now()
   where message.id = (
     select queued.id
       from public.claude_session_messages as queued
      where queued.status = 'queued'
        and not exists (
          select 1
            from public.claude_session_messages as in_flight
           where in_flight.cloud_session_id = queued.cloud_session_id
             and in_flight.status = 'sending'
        )
      order by queued.created_at
      limit 1
      for update skip locked
   )
  returning message.*;
end;
$$;

revoke all on function public.claim_claude_session_message(text, integer) from public, anon, authenticated;
grant execute on function public.claim_claude_session_message(text, integer) to service_role;

update public.carmen_project_requests
   set status = 'failed',
       parked_prompt = null,
       error = 'dropped while the worker was busy; the project handled its content'
 where id in (
         '17f0515d-7d39-4078-9b1f-445e9ecc5273',
         'ea126f48-d2af-47dc-815f-12524ec715eb'
       )
   and status = 'parked';
