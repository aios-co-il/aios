-- Grok hand-off (15.12): a Claude project thread (Lilo, CTO, Automator, marketing) hands a task
-- to David's Grok agent with one SQL call, and Grok answers back into that thread.
--
--   select public.grok_handoff('<from>', '<task>', '<context>', '<reply session_…>');
--     posts {from, task, context, reply_session, request_id} to the Cursor Automation webhook
--     whose URL and Authorization header value live in Vault (grok_handoff_webhook_url,
--     grok_handoff_webhook_auth). reply_session must be the session of an active chat route,
--     which also gives the tenant and the conversation the answer is filed under.
--   select public.grok_handoff_reply('<request_id>', '<answer>');
--     Grok's answer, queued into the reply session like any project message.
--
-- Service role only. Changes no existing row. Safe to re-run.

create table if not exists public.grok_handoffs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  route_id uuid not null references public.carmen_project_routes (id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  from_label text not null check (char_length(from_label) between 1 and 80),
  task text not null check (char_length(task) between 1 and 20000),
  reply_session text not null check (reply_session ~ '^session_[A-Za-z0-9]+$'),
  status text not null default 'sent' check (status in ('sent', 'answered')),
  http_request_id bigint,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists grok_handoffs_tenant_created_idx
  on public.grok_handoffs (tenant_id, created_at desc);

alter table public.grok_handoffs enable row level security;
revoke all on table public.grok_handoffs from public, anon, authenticated;
grant all on table public.grok_handoffs to service_role;

comment on table public.grok_handoffs is
  'Tasks a Claude project handed to the Grok agent, and where its answer goes. Service role only.';

create or replace function public.grok_handoff(
  p_from text,
  p_task text,
  p_context text default null,
  p_reply_session text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_route public.carmen_project_routes;
  v_conversation uuid;
  v_url text;
  v_auth text;
  v_id uuid := gen_random_uuid();
  v_req bigint;
begin
  if coalesce(btrim(p_task), '') = '' then
    raise exception 'grok_handoff: the task is empty';
  end if;
  if coalesce(btrim(p_from), '') = '' then
    raise exception 'grok_handoff: say who hands the task over (from)';
  end if;
  if coalesce(p_reply_session, '') !~ '^session_[A-Za-z0-9]+$' then
    raise exception 'grok_handoff: reply_session must be a session_… id';
  end if;

  -- Answers go only to an active chat route's own session: that is the thread asking.
  select * into v_route
    from public.carmen_project_routes
   where cloud_session_id = p_reply_session and active and purpose = 'chat'
   order by created_at
   limit 1;
  if v_route.id is null then
    raise exception 'grok_handoff: % is not the session of an active project route', p_reply_session;
  end if;

  select conversation_id into v_conversation
    from public.carmen_project_requests
   where route_id = v_route.id and tenant_id = v_route.tenant_id
   order by created_at desc
   limit 1;
  if v_conversation is null then
    raise exception 'grok_handoff: route % has no conversation yet', v_route.label;
  end if;

  if (select count(*) from public.grok_handoffs
       where tenant_id = v_route.tenant_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'grok_handoff: 30 hand-offs an hour reached';
  end if;

  select decrypted_secret into v_url
    from vault.decrypted_secrets where name = 'grok_handoff_webhook_url' limit 1;
  select decrypted_secret into v_auth
    from vault.decrypted_secrets where name = 'grok_handoff_webhook_auth' limit 1;
  if coalesce(v_url, '') !~ '^https://\S+$' or coalesce(btrim(v_auth), '') = '' then
    raise exception 'grok_handoff: Vault secrets grok_handoff_webhook_url / grok_handoff_webhook_auth are not set';
  end if;

  select net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', btrim(v_auth)
    ),
    body := jsonb_build_object(
      'from', left(btrim(p_from), 80),
      'task', p_task,
      'context', coalesce(p_context, ''),
      'reply_session', p_reply_session,
      'request_id', v_id::text
    ),
    timeout_milliseconds := 30000
  ) into v_req;

  insert into public.grok_handoffs
    (id, tenant_id, route_id, conversation_id, from_label, task, reply_session, http_request_id)
  values
    (v_id, v_route.tenant_id, v_route.id, v_conversation, left(btrim(p_from), 80),
     left(p_task, 20000), p_reply_session, v_req);

  return jsonb_build_object('request_id', v_id, 'http_request_id', v_req, 'route', v_route.label);
end;
$function$;

create or replace function public.grok_handoff_reply(
  p_request_id uuid,
  p_answer text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_handoff public.grok_handoffs;
  v_message uuid;
begin
  if coalesce(btrim(p_answer), '') = '' then
    raise exception 'grok_handoff_reply: the answer is empty';
  end if;

  select * into v_handoff from public.grok_handoffs where id = p_request_id for update;
  if v_handoff.id is null then
    raise exception 'grok_handoff_reply: request % not found', p_request_id;
  end if;
  if v_handoff.status = 'answered' then
    raise exception 'grok_handoff_reply: request % was already answered', p_request_id;
  end if;

  insert into public.claude_session_messages
    (tenant_id, conversation_id, cloud_session_id, via, status, prompt)
  values
    (v_handoff.tenant_id, v_handoff.conversation_id, v_handoff.reply_session, 'project', 'queued',
     format(E'[Grok answer to request %s from %s]\n%s', v_handoff.id, v_handoff.from_label,
            left(p_answer, 20000)))
  returning id into v_message;

  update public.grok_handoffs
     set status = 'answered', answered_at = now()
   where id = v_handoff.id and tenant_id = v_handoff.tenant_id;

  return jsonb_build_object('queued_message_id', v_message, 'reply_session', v_handoff.reply_session);
end;
$function$;

revoke all on function public.grok_handoff(text, text, text, text) from public, anon, authenticated;
grant execute on function public.grok_handoff(text, text, text, text) to service_role;
revoke all on function public.grok_handoff_reply(uuid, text) from public, anon, authenticated;
grant execute on function public.grok_handoff_reply(uuid, text) to service_role;
