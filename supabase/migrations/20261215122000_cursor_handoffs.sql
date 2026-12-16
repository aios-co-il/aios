-- Cursor two-way pipe: Claude project threads launch Cursor Cloud Agents, check status,
-- send follow-ups, and receive answers back into the asking reply_session.
--
-- Shared helper:
--   public.deliver_route_session_message(tenant_id, route_id, conversation_id, reply_session, prompt)
--     Verifies the route is an active chat route for that tenant and session, then queues one
--     message into public.claude_session_messages. Used by both grok_handoff_reply and
--     cursor_handoff_reply so delivery rules live in one place.
--
-- Service role only. Does not alter RLS, grants, or policies of existing tables.

create table if not exists public.cursor_handoffs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  route_id uuid not null references public.carmen_project_routes (id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  reply_session text not null check (reply_session ~ '^session_[A-Za-z0-9]+$'),
  cursor_agent_id text not null check (char_length(cursor_agent_id) between 1 and 200),
  agent_name text not null default 'cursor' check (char_length(agent_name) between 1 and 120),
  run_id text,
  task text not null check (char_length(task) between 1 and 20000),
  status text not null default 'sent' check (status in ('sent', 'answered', 'finished', 'error')),
  pr_url text,
  last_checked_at timestamptz,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists cursor_handoffs_tenant_created_idx
  on public.cursor_handoffs (tenant_id, created_at desc);

create index if not exists cursor_handoffs_sweep_idx
  on public.cursor_handoffs (created_at)
  where status = 'sent';

alter table public.cursor_handoffs enable row level security;
revoke all on table public.cursor_handoffs from public, anon, authenticated;
grant all on table public.cursor_handoffs to service_role;

comment on table public.cursor_handoffs is
  'Tasks a Claude project handed to a Cursor Cloud Agent, and where its answer goes. Service role only.';

-- Delivers one queued message into an active chat route's Claude session for the given tenant.
create or replace function public.deliver_route_session_message(
  p_tenant_id uuid,
  p_route_id uuid,
  p_conversation_id uuid,
  p_reply_session text,
  p_prompt text
)
returns uuid
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_route_id uuid;
  v_message uuid;
begin
  if coalesce(btrim(p_prompt), '') = '' then
    raise exception 'deliver_route_session_message: prompt is empty';
  end if;
  if coalesce(p_reply_session, '') !~ '^session_[A-Za-z0-9]+$' then
    raise exception 'deliver_route_session_message: reply_session must be a session_... id';
  end if;

  select id into v_route_id
    from public.carmen_project_routes
   where id = p_route_id
     and tenant_id = p_tenant_id
     and cloud_session_id = p_reply_session
     and active
     and purpose = 'chat'
   limit 1;
  if v_route_id is null then
    raise exception 'deliver_route_session_message: route is not an active chat route for this tenant and session';
  end if;

  insert into public.claude_session_messages
    (tenant_id, conversation_id, cloud_session_id, via, status, prompt)
  values
    (p_tenant_id, p_conversation_id, p_reply_session, 'project', 'queued', left(p_prompt, 20000))
  returning id into v_message;

  return v_message;
end;
$function$;

revoke all on function public.deliver_route_session_message(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.deliver_route_session_message(uuid, uuid, uuid, text, text) to service_role;

-- Reuses deliver_route_session_message so Grok and Cursor replies share one active-route delivery path.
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

  v_message := public.deliver_route_session_message(
    v_handoff.tenant_id,
    v_handoff.route_id,
    v_handoff.conversation_id,
    v_handoff.reply_session,
    format(E'[Grok answer to request %s from %s]\n%s', v_handoff.id, v_handoff.from_label, left(p_answer, 20000))
  );

  update public.grok_handoffs
     set status = 'answered', answered_at = now()
   where id = v_handoff.id and tenant_id = v_handoff.tenant_id;

  return jsonb_build_object('queued_message_id', v_message, 'reply_session', v_handoff.reply_session);
end;
$function$;

revoke all on function public.grok_handoff_reply(uuid, text) from public, anon, authenticated;
grant execute on function public.grok_handoff_reply(uuid, text) to service_role;

-- Delivers one prefixed answer or terminal sweep status for a Cursor handoff. Idempotent: at most one message per handoff.
create or replace function public.cursor_handoff_reply(
  p_handoff_id uuid,
  p_tenant_id uuid,
  p_text text,
  p_target_status text default 'answered',
  p_pr_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_handoff public.cursor_handoffs;
  v_message uuid;
  v_prompt text;
begin
  if p_tenant_id is null then
    raise exception 'cursor_handoff_reply: tenant_id is required';
  end if;
  if coalesce(btrim(p_text), '') = '' then
    raise exception 'cursor_handoff_reply: text is empty';
  end if;
  if p_target_status not in ('answered', 'finished', 'error') then
    raise exception 'cursor_handoff_reply: invalid target status %', coalesce(p_target_status, 'null');
  end if;

  select * into v_handoff
    from public.cursor_handoffs
   where id = p_handoff_id
     and tenant_id = p_tenant_id
     for update;
  if v_handoff.id is null then
    raise exception 'cursor_handoff_reply: handoff not found for tenant';
  end if;

  if v_handoff.status <> 'sent' then
    return jsonb_build_object(
      'already_answered', true,
      'status', v_handoff.status,
      'reply_session', v_handoff.reply_session,
      'queued_message_id', null
    );
  end if;

  v_prompt := format(
    E'[Cursor agent %s]\n%s',
    coalesce(nullif(btrim(v_handoff.agent_name), ''), 'cursor'),
    left(btrim(p_text), 19800)
  );

  v_message := public.deliver_route_session_message(
    v_handoff.tenant_id,
    v_handoff.route_id,
    v_handoff.conversation_id,
    v_handoff.reply_session,
    v_prompt
  );

  update public.cursor_handoffs
     set status = p_target_status,
         answered_at = now(),
         pr_url = coalesce(nullif(btrim(p_pr_url), ''), pr_url),
         last_checked_at = now()
   where id = v_handoff.id
     and tenant_id = v_handoff.tenant_id;

  return jsonb_build_object(
    'already_answered', false,
    'status', p_target_status,
    'reply_session', v_handoff.reply_session,
    'queued_message_id', v_message
  );
end;
$function$;

revoke all on function public.cursor_handoff_reply(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.cursor_handoff_reply(uuid, uuid, text, text, text) to service_role;

-- Every 5 minutes: check overdue Cursor handoffs (>10m, still sent) and post one terminal status line.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'cursor-handoff-sweep cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cursor-handoff-sweep') THEN
    RAISE NOTICE 'cursor-handoff-sweep cron: job already exists, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'cursor-handoff-sweep cron: vault secrets project_url / service_role_key missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'cursor-handoff-sweep',
    '*/5 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/cursor-handoff-sweep',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 120000
      );
    $cron$
  );
END;
$$;
