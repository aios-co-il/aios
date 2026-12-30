-- Two-way message box between David's Claude projects and the Grok Bot app, used through the
-- carmen-tools-mcp tools bridge_send and bridge_poll. Service-role only: RLS is on with no policy,
-- and both RPCs check that the user belongs to the tenant. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.agent_bridge_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  sender text NOT NULL CHECK (sender IN ('claude', 'grok')),
  recipient text NOT NULL CHECK (recipient IN ('claude', 'grok') AND recipient <> sender),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  reply_to uuid REFERENCES public.agent_bridge_messages (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

ALTER TABLE public.agent_bridge_messages ENABLE ROW LEVEL SECURITY;

-- Finds the unread messages of one inbox quickly.
CREATE INDEX IF NOT EXISTS agent_bridge_messages_inbox_idx
  ON public.agent_bridge_messages (tenant_id, user_id, recipient, created_at)
  WHERE read_at IS NULL;

REVOKE ALL ON TABLE public.agent_bridge_messages FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.agent_bridge_messages TO service_role;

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
  if p_sender not in ('claude', 'grok') or p_recipient not in ('claude', 'grok') or p_sender = p_recipient then
    raise exception 'bridge_send: sender and recipient must be claude and grok';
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
  if p_inbox not in ('claude', 'grok') then
    raise exception 'bridge_poll: inbox must be claude or grok';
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
