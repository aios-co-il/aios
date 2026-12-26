-- Adds Codex as a third party of the message bridge: widens the sender and recipient checks and
-- replaces bridge_send and bridge_poll to accept it. Changes no row. Safe to re-run.

ALTER TABLE public.agent_bridge_messages DROP CONSTRAINT IF EXISTS agent_bridge_messages_sender_check;
ALTER TABLE public.agent_bridge_messages ADD CONSTRAINT agent_bridge_messages_sender_check
  CHECK (sender IN ('claude', 'grok', 'codex'));
ALTER TABLE public.agent_bridge_messages DROP CONSTRAINT IF EXISTS agent_bridge_messages_recipient_check;
ALTER TABLE public.agent_bridge_messages ADD CONSTRAINT agent_bridge_messages_recipient_check
  CHECK (recipient IN ('claude', 'grok', 'codex') AND recipient <> sender);

-- Adds one message to the other side's inbox; at most 100 unread per inbox, and messages older than 14 days are purged.
CREATE OR REPLACE FUNCTION public.bridge_send(
  p_tenant_id uuid,
  p_user_id uuid,
  p_sender text,
  p_recipient text,
  p_body text,
  p_reply_to uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_id uuid;
  v_unread integer;
begin
  if p_tenant_id is null or p_user_id is null then
    raise exception 'bridge_send: tenant_id and user_id are required';
  end if;
  if not exists (
    select 1 from public.tenant_users tu
    where tu.tenant_id = p_tenant_id and tu.user_id = p_user_id
  ) then
    raise exception 'bridge_send: user is not a member of the tenant';
  end if;
  if p_sender not in ('claude', 'grok', 'codex') or p_recipient not in ('claude', 'grok', 'codex') or p_sender = p_recipient then
    raise exception 'bridge_send: sender and recipient must be two different parties of claude, grok and codex';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'bridge_send: body must be 1-4000 characters';
  end if;
  if p_reply_to is not null and not exists (
    select 1 from public.agent_bridge_messages m
    where m.id = p_reply_to and m.tenant_id = p_tenant_id and m.user_id = p_user_id
  ) then
    raise exception 'bridge_send: reply_to not found';
  end if;

  delete from public.agent_bridge_messages
  where tenant_id = p_tenant_id and user_id = p_user_id
    and created_at < now() - interval '14 days';

  select count(*) into v_unread
  from public.agent_bridge_messages
  where tenant_id = p_tenant_id and user_id = p_user_id
    and recipient = p_recipient and read_at is null;
  if v_unread >= 100 then
    raise exception 'bridge_send: inbox of % already has % unread messages', p_recipient, v_unread;
  end if;

  insert into public.agent_bridge_messages (tenant_id, user_id, sender, recipient, body, reply_to)
  values (p_tenant_id, p_user_id, p_sender, p_recipient, btrim(p_body), p_reply_to)
  returning id into v_id;

  return jsonb_build_object('sent', true, 'id', v_id, 'to', p_recipient);
end;
$function$;

REVOKE ALL ON FUNCTION public.bridge_send(uuid, uuid, text, text, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bridge_send(uuid, uuid, text, text, text, uuid)
  TO service_role;

-- Returns the oldest unread messages of one inbox (up to p_limit) and marks them read in the same statement.
CREATE OR REPLACE FUNCTION public.bridge_poll(
  p_tenant_id uuid,
  p_user_id uuid,
  p_inbox text,
  p_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_result jsonb;
begin
  if p_tenant_id is null or p_user_id is null then
    raise exception 'bridge_poll: tenant_id and user_id are required';
  end if;
  if not exists (
    select 1 from public.tenant_users tu
    where tu.tenant_id = p_tenant_id and tu.user_id = p_user_id
  ) then
    raise exception 'bridge_poll: user is not a member of the tenant';
  end if;
  if p_inbox not in ('claude', 'grok', 'codex') then
    raise exception 'bridge_poll: inbox must be claude, grok or codex';
  end if;

  with picked as (
    select id from public.agent_bridge_messages
    where tenant_id = p_tenant_id and user_id = p_user_id
      and recipient = p_inbox and read_at is null
    order by created_at
    limit greatest(1, least(coalesce(p_limit, 20), 50))
    for update skip locked
  ), marked as (
    update public.agent_bridge_messages m
    set read_at = now()
    from picked
    where m.id = picked.id and m.tenant_id = p_tenant_id
    returning m.id, m.sender, m.body, m.reply_to, m.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'from', sender, 'body', body, 'reply_to', reply_to, 'created_at', created_at
  ) order by created_at), '[]'::jsonb)
  into v_result
  from marked;

  return v_result;
end;
$function$;

REVOKE ALL ON FUNCTION public.bridge_poll(uuid, uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bridge_poll(uuid, uuid, text, integer)
  TO service_role;
