-- One running conversation for every member who has their own Claude (AIOS × Claude), as
-- 20270101105000_carmen_one_thread gave the owner of a Claude project: WhatsApp, the app's chat,
-- its calls and what they typed in Claude, in one place and in time order.
--
-- own_claude_label(org):            the name of the signed-in member's own Claude, null without one.
-- own_claude_thread(org, ...):      the signed-in member's thread, newest first.
-- own_claude_thread_for_message:    the last messages, sent along with what the member just wrote
--                                   from their own phone or in the app, since each message opens
--                                   a new Claude session that remembers nothing.
-- own_claude_thread_read / _log:    the member's Claude reads the thread, and keeps there what the
--                                   member typed in Claude itself. For claude-byo-mcp.
--
-- Access: no policy or table grant changes. Each function takes one member of one org and reads
--   that member's own conversations, and WhatsApp only from their own phone: the one an org admin
--   set, else the only phone of their connection that is not another member's. Another person who
--   may write to the same Claude stays out, and while a message of theirs can still be answered
--   (two hours) the Claude it woke can neither read the thread nor add to it.
--   carmen_route_thread and claude_project_log keep their results, access and grants; the parts
--   both kinds of thread need moved to helpers.
-- Rollback: restore carmen_route_thread and claude_project_log from 20270101105000, then drop the
--   functions this migration adds.

-- Whether a saved line only says that a message was passed on. The project's own answer is in the
-- thread, so the line is left out. Internal.
CREATE OR REPLACE FUNCTION public.is_passed_on_line(p_role text, p_content text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $function$
  select p_role = 'assistant'
    and p_content ~ '(^|\n\n)(\S+ )?העברתי ל[^\n]+ התשובה ת(גיע לכאן|ופיע כאן)\.\s*$';
$function$;

REVOKE ALL ON FUNCTION public.is_passed_on_line(text, text)
  FROM PUBLIC, anon, authenticated, service_role;

-- The messages kept inside these conversations (app chats, calls, what was logged from Claude),
-- each once. p_word is a word the app puts before a typed message, removed here; null for none.
-- Internal: the caller decides whose conversations they are.
CREATE OR REPLACE FUNCTION public.ai_conversations_said(p_conversation_ids uuid[], p_word text)
RETURNS TABLE (id text, surface text, role text, content text, created_at timestamptz, "position" bigint)
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  with in_lists as (
    select c.id || ':' || said.position as id,
      c.id as conversation_id,
      c.created_at as opened_at,
      case
        when c.title like 'Claude · %' then 'claude'
        when c.title like 'שיחה קולית%' then 'call'
        else 'app'
      end as surface,
      said.message->>'role' as role,
      -- The app opens a typed message with the project's word so the server routes it.
      case
        when said.message->>'role' = 'user'
          and starts_with(said.message->>'content', p_word || ' ')
        then substr(said.message->>'content', char_length(p_word) + 2)
        else said.message->>'content'
      end as content,
      -- A message saved before times were kept is dated at its conversation's start.
      coalesce((said.message->>'at')::timestamptz, c.created_at) as created_at,
      said.position
    from public.ai_conversations c
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(c.messages) = 'array' then c.messages else '[]'::jsonb end
    ) with ordinality as said(message, position)
    where c.id = any (p_conversation_ids)
  )
  -- A new app conversation starts with a copy of what was said before it, a call included. The
  -- copy is left out: the same words in a call or in an earlier conversation, close in time or
  -- too long to be said twice.
  select l.id, l.surface, l.role, l.content, l.created_at, l.position
  from in_lists l
  where l.surface <> 'app'
    or not exists (
      select 1
      from in_lists o
      where o.role = l.role
        and o.content = l.content
        and o.conversation_id <> l.conversation_id
        and (o.surface = 'call' or (o.surface = 'app' and o.opened_at < l.opened_at))
        and (
          char_length(l.content) >= 20
          or o.created_at between l.created_at - interval '2 hours' and l.created_at + interval '2 hours'
        )
    );
$function$;

REVOKE ALL ON FUNCTION public.ai_conversations_said(uuid[], text)
  FROM PUBLIC, anon, authenticated, service_role;

-- As in 20270101105000; the app's chats, calls and Claude's are read by ai_conversations_said.
CREATE OR REPLACE FUNCTION public.carmen_route_thread(
  p_route_id uuid,
  p_after timestamptz,
  p_before timestamptz,
  p_limit integer
)
RETURNS TABLE (id text, surface text, role text, content text, created_at timestamptz)
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  with route as (
    select r.id, r.tenant_id, r.owner_user_id, r.label, r.trigger_word, r.is_default
    from public.carmen_project_routes r
    where r.id = p_route_id and r.active and r.purpose = 'chat'
  ),
  kept as (
    select c.id, c.title, c.updated_at, c.routing_mode,
      c.title = 'WhatsApp · ' || route.label as is_whatsapp,
      c.title = 'Claude · ' || route.label as is_claude
    from route
    join public.ai_conversations c
      on c.tenant_id = route.tenant_id
     and c.user_id = route.owner_user_id
    where c.updated_at > now() - interval '30 days'
  ),
  in_whatsapp as (
    select m.id::text as id, 'whatsapp' as surface, m.role, m.content, m.created_at, 0::bigint as position
    from kept
    join route on true
    join public.ai_conversation_messages m
      on m.conversation_id = kept.id
     and m.tenant_id = route.tenant_id
    where kept.is_whatsapp
      and m.metadata->>'private_chat' = 'true'
      and m.created_at > p_after
      and m.created_at < p_before
  ),
  in_lists as (
    select array_agg(kept.id) as conversation_ids
    from kept
    join route on true
    where kept.updated_at > p_after
      and (
        kept.is_claude
        or (
          coalesce(kept.title, '') not like 'WhatsApp · %'
          and coalesce(kept.title, '') not like 'Claude · %'
          and kept.routing_mode = 'internal'
          and (
            exists (
              select 1 from public.carmen_project_requests q
              where q.conversation_id = kept.id and q.route_id = route.id
            )
            or (route.is_default and not exists (
              select 1 from public.carmen_project_requests q where q.conversation_id = kept.id
            ))
          )
        )
      )
  ),
  every_message as (
    select * from in_whatsapp
    union all
    select o.*
    from route
    join in_lists on true
    cross join lateral public.ai_conversations_said(in_lists.conversation_ids, route.trigger_word) o
    where o.created_at > p_after and o.created_at < p_before
  )
  select e.id, e.surface, e.role, e.content, e.created_at
  from every_message e
  where e.role in ('user', 'assistant')
    and btrim(coalesce(e.content, '')) <> ''
    and not public.is_passed_on_line(e.role, e.content)
  order by e.created_at desc, e.position desc, e.id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$function$;

REVOKE ALL ON FUNCTION public.carmen_route_thread(uuid, timestamptz, timestamptz, integer)
  FROM PUBLIC, anon, authenticated, service_role;

-- Keeps what a member wrote in Claude and its answer in the member's own conversation for that
-- Claude. Either text may be null. The same p_ref is kept once, so a retry is safe. Internal: the
-- callers decide whose conversation it is.
CREATE OR REPLACE FUNCTION public.claude_log_keep(
  p_tenant_id uuid,
  p_user_id uuid,
  p_label text,
  p_ref text,
  p_owner_text text,
  p_answer text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_title text := 'Claude · ' || p_label;
  v_conversation uuid;
  v_messages jsonb;
  v_added jsonb;
  v_now timestamptz := clock_timestamp();
begin
  if coalesce(p_ref, '') !~ '^[A-Za-z0-9_.:-]{1,120}$' then
    raise exception 'claude log: ref must be 1-120 of A-Z a-z 0-9 _ . : -';
  end if;
  if btrim(coalesce(p_owner_text, '') || coalesce(p_answer, '')) = '' then
    raise exception 'claude log: nothing to keep';
  end if;
  if char_length(coalesce(p_owner_text, '')) > 8000 or char_length(coalesce(p_answer, '')) > 8000 then
    raise exception 'claude log: a text is longer than 8000 characters';
  end if;

  -- One conversation per member and Claude, also when two answers are kept at once.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'claude_log', p_tenant_id, p_user_id, v_title), 0));
  select c.id, c.messages into v_conversation, v_messages
  from public.ai_conversations c
  where c.tenant_id = p_tenant_id
    and c.user_id = p_user_id
    and c.title = v_title
  order by c.updated_at desc
  limit 1;
  if v_conversation is null then
    insert into public.ai_conversations (tenant_id, user_id, title, messages)
    values (p_tenant_id, p_user_id, v_title, '[]'::jsonb)
    returning id into v_conversation;
  end if;

  if exists (
    select 1 from jsonb_array_elements(coalesce(v_messages, '[]'::jsonb)) as kept(message)
    where kept.message->>'ref' = p_ref
  ) then
    return jsonb_build_object('saved', 0);
  end if;

  select jsonb_agg(jsonb_build_object(
    'role', said.role, 'content', btrim(said.content), 'at', v_now, 'ref', p_ref
  ) order by said.position) into v_added
  from (values (1, 'user', p_owner_text), (2, 'assistant', p_answer)) as said(position, role, content)
  where btrim(coalesce(said.content, '')) <> '';

  -- The last 400 messages are kept: the thread shows the last 30 days.
  update public.ai_conversations c
  set updated_at = now(),
    messages = (
      select jsonb_agg(kept.message order by kept.position)
      from (
        select m.message, m.position
        from jsonb_array_elements(coalesce(v_messages, '[]'::jsonb) || v_added)
          with ordinality as m(message, position)
        order by m.position desc
        limit 400
      ) as kept
    )
  where c.id = v_conversation and c.tenant_id = p_tenant_id;
  return jsonb_build_object('saved', jsonb_array_length(v_added));
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_log_keep(uuid, uuid, text, text, text, text)
  FROM PUBLIC, anon, authenticated, service_role;

-- As in 20270101105000; the keeping itself is claude_log_keep.
CREATE OR REPLACE FUNCTION public.claude_project_log(
  p_project_id text,
  p_ref text,
  p_owner_text text,
  p_answer text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_route public.carmen_project_routes := public.claude_project_chat_route(p_project_id);
begin
  return public.claude_log_keep(
    v_route.tenant_id, v_route.owner_user_id, v_route.label, p_ref, p_owner_text, p_answer
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_log(text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_log(text, text, text, text) TO service_role;

-- ── A member's own Claude ──────────────────────────────────────────────────────────────────

-- The member's active connections to their own Claude in this org; none when the org's switch is
-- off or they left the org. Internal.
CREATE OR REPLACE FUNCTION public.own_claude_routes(p_tenant_id uuid, p_user_id uuid)
RETURNS TABLE (route_id uuid, label text, integration_id uuid, allowed_phones text[], is_first boolean)
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  select r.id, r.label, k.integration_id, r.allowed_phones,
    -- The order tenant_claude_app_fire picks by.
    row_number() over (order by (k.integration_id is null) desc, r.updated_at desc, r.id) = 1
  from public.tenant_claude_routes r
  join public.tenant_claude_links k on k.id = r.link_id and k.tenant_id = r.tenant_id
  join public.tenant_claude_settings s on s.tenant_id = r.tenant_id and s.claude_byo_enabled
  join public.tenant_users tu on tu.tenant_id = r.tenant_id and tu.user_id = k.user_id
  where r.tenant_id = p_tenant_id
    and k.user_id = p_user_id
    and r.active
    and r.delivery = 'routine_fire'
    and k.status <> 'disabled';
$function$;

REVOKE ALL ON FUNCTION public.own_claude_routes(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- The member's own WhatsApp phone among those their Claude answers: the one an org admin set,
-- else the only one that is not another member's. Null when it would be a guess. Internal.
CREATE OR REPLACE FUNCTION public.own_claude_phone(p_tenant_id uuid, p_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  with allowed as (
    select distinct public.carmen_normalize_staff_phone(a.phone) as phone
    from public.own_claude_routes(p_tenant_id, p_user_id) r
    cross join lateral unnest(r.allowed_phones) as a(phone)
  ),
  known as (
    select m.user_id, m.phone from public.tenant_member_phones m where m.tenant_id = p_tenant_id
    union
    select c.user_id, c.phone from public.tenant_claude_members c
    where c.tenant_id = p_tenant_id and c.phone is not null
  ),
  mine as (
    select a.phone from allowed a join known k on k.phone = a.phone and k.user_id = p_user_id
  ),
  unnamed as (
    select a.phone from allowed a
    where not exists (select 1 from known k where k.phone = a.phone)
      and not exists (select 1 from known k where k.user_id = p_user_id)
  ),
  candidates as (
    select phone from mine
    union
    select phone from unnamed
  )
  select min(phone) from candidates having count(*) = 1;
$function$;

REVOKE ALL ON FUNCTION public.own_claude_phone(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- The member's private WhatsApp chat with their own Claude. On the line their Claude is connected
-- to, when it is a line they may read anyway (the org's, their own or one shared with the org), the
-- whole chat with their phone. On any other line only what was said within a minute of a message
-- that woke their Claude and of its answer. Internal.
CREATE OR REPLACE FUNCTION public.own_claude_whatsapp(
  p_tenant_id uuid,
  p_user_id uuid,
  p_after timestamptz,
  p_before timestamptz
)
RETURNS TABLE (id text, role text, content text, created_at timestamptz)
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  with me as materialized (
    select public.own_claude_phone(p_tenant_id, p_user_id) as phone
  ),
  routes as materialized (
    select * from public.own_claude_routes(p_tenant_id, p_user_id)
  ),
  own_lines as materialized (
    select i.id
    from routes
    join public.tenant_integrations i on i.id = routes.integration_id and i.tenant_id = p_tenant_id
    where i.user_id is null or i.user_id = p_user_id or i.connection_visibility = 'org'
  ),
  asked as materialized (
    select q.integration_id, q.created_at, q.replied_at
    from public.tenant_claude_requests q
    join routes on routes.route_id = q.route_id
    join me on me.phone = public.carmen_normalize_staff_phone(q.chat_phone)
    where q.tenant_id = p_tenant_id
  ),
  said as materialized (
    select m.id, m.direction, btrim(m.message_text) as content, m.created_at
    from me
    join public.chat_messages m
      on m.tenant_id = p_tenant_id
     and m.sender_phone in (me.phone, regexp_replace(me.phone, '^972', '0'))
    where m.group_id is null
      and m.is_blocked is not true
      and m.created_at > greatest(p_after, now() - interval '30 days')
      and m.created_at < p_before
      and btrim(coalesce(m.message_text, '')) <> ''
      and (
        exists (select 1 from own_lines where own_lines.id = m.integration_id)
        or exists (
          select 1 from asked
          where asked.integration_id = m.integration_id
            and (
              m.created_at between asked.created_at - interval '1 minute' and asked.created_at + interval '1 minute'
              or m.created_at between asked.replied_at - interval '1 minute' and asked.replied_at + interval '1 minute'
            )
        )
      )
  ),
  -- The gateway stores a second copy of what the line sends; one is enough.
  in_order as (
    select s.*,
      lag(s.direction) over w as last_direction,
      lag(s.content) over w as last_content
    from said s
    window w as (order by s.created_at, s.id)
  )
  select o.id::text, case when o.direction = 'inbound' then 'user' else 'assistant' end,
    o.content, o.created_at
  from in_order o
  where o.direction = 'inbound'
    or (o.direction, o.content) is distinct from (o.last_direction, o.last_content);
$function$;

REVOKE ALL ON FUNCTION public.own_claude_whatsapp(uuid, uuid, timestamptz, timestamptz)
  FROM PUBLIC, anon, authenticated, service_role;

-- The member's thread with their own Claude in the last 30 days, newest first: WhatsApp, the
-- app's chats and calls in this org, and what was logged from Claude. What they said to a Claude
-- project of theirs is in that project's thread. Internal to the functions below.
CREATE OR REPLACE FUNCTION public.own_claude_messages(
  p_tenant_id uuid,
  p_user_id uuid,
  p_after timestamptz,
  p_before timestamptz,
  p_limit integer
)
RETURNS TABLE (id text, surface text, role text, content text, created_at timestamptz)
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  with own as (
    select r.label from public.own_claude_routes(p_tenant_id, p_user_id) r where r.is_first
  ),
  kept as (
    select array_agg(c.id) as conversation_ids
    from own
    join public.ai_conversations c on c.tenant_id = p_tenant_id and c.user_id = p_user_id
    where c.updated_at > greatest(p_after, now() - interval '30 days')
      and (
        c.title = 'Claude · ' || own.label
        or (
          coalesce(c.title, '') not like 'WhatsApp · %'
          and coalesce(c.title, '') not like 'Claude · %'
          and c.routing_mode = 'internal'
          and not exists (
            select 1 from public.carmen_project_requests q where q.conversation_id = c.id
          )
          -- A chat that woke nobody belongs to the member's default project, when they have one.
          and (
            exists (select 1 from public.tenant_claude_requests q where q.app_conversation_id = c.id)
            or not exists (
              select 1 from public.carmen_project_routes r
              where r.tenant_id = p_tenant_id and r.owner_user_id = p_user_id
                and r.active and r.purpose = 'chat' and r.is_default
            )
          )
        )
      )
  ),
  every_message as (
    select w.id, 'whatsapp' as surface, w.role, w.content, w.created_at, 0::bigint as position
    from own
    cross join lateral public.own_claude_whatsapp(p_tenant_id, p_user_id, p_after, p_before) w
    union all
    select s.*
    from kept
    cross join lateral public.ai_conversations_said(kept.conversation_ids, null) s
    where s.created_at > p_after and s.created_at < p_before
  )
  select e.id, e.surface, e.role, e.content, e.created_at
  from every_message e
  where e.role in ('user', 'assistant')
    and btrim(coalesce(e.content, '')) <> ''
    and not public.is_passed_on_line(e.role, e.content)
  order by e.created_at desc, e.position desc, e.id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$function$;

REVOKE ALL ON FUNCTION public.own_claude_messages(uuid, uuid, timestamptz, timestamptz, integer)
  FROM PUBLIC, anon, authenticated, service_role;

-- The name of the signed-in member's own Claude in this org, or null without one.
CREATE OR REPLACE FUNCTION public.own_claude_label(p_tenant_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  select r.label from public.own_claude_routes(p_tenant_id, auth.uid()) r where r.is_first;
$function$;

REVOKE ALL ON FUNCTION public.own_claude_label(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.own_claude_label(uuid) TO authenticated;

-- The signed-in member's own thread, newest first; no rows for anyone without their own Claude in
-- this org. Nobody can name another member, a super admin included.
CREATE OR REPLACE FUNCTION public.own_claude_thread(
  p_tenant_id uuid,
  p_before timestamptz DEFAULT NULL,
  p_limit integer DEFAULT 60
)
RETURNS TABLE (id text, surface text, role text, content text, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  select * from public.own_claude_messages(
    p_tenant_id, auth.uid(), '-infinity', coalesce(p_before, 'infinity'), p_limit
  );
$function$;

REVOKE ALL ON FUNCTION public.own_claude_thread(uuid, timestamptz, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.own_claude_thread(uuid, timestamptz, integer) TO authenticated;

-- What the member said and heard in the last day, oldest first, to go with the message they just
-- wrote. p_phone is the WhatsApp phone it came from, and another person's gets no rows; null is the
-- app, where the caller has checked who is signed in.
CREATE OR REPLACE FUNCTION public.own_claude_thread_for_message(
  p_tenant_id uuid,
  p_user_id uuid,
  p_phone text DEFAULT NULL
)
RETURNS TABLE (created_at timestamptz, surface text, role text, content text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  select t.created_at, t.surface, t.role, t.content
  from public.own_claude_messages(
    p_tenant_id, p_user_id, now() - interval '1 day', 'infinity', 12
  ) with ordinality as t(id, surface, role, content, created_at, newest)
  where p_phone is null
    or public.carmen_normalize_staff_phone(p_phone) = public.own_claude_phone(p_tenant_id, p_user_id)
  order by t.newest desc;
$function$;

REVOKE ALL ON FUNCTION public.own_claude_thread_for_message(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.own_claude_thread_for_message(uuid, uuid, text) TO service_role;

-- Refuses a member without their own Claude, and while it may be answering another person's
-- WhatsApp message: that session has the same connection, and must not reach the thread. Internal.
CREATE OR REPLACE FUNCTION public.own_claude_thread_open(p_tenant_id uuid, p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_label text;
  v_phone text := public.own_claude_phone(p_tenant_id, p_user_id);
begin
  select r.label into v_label
  from public.own_claude_routes(p_tenant_id, p_user_id) r
  where r.is_first;
  if v_label is null then
    raise exception 'own claude thread: no active connection';
  end if;
  if exists (
    select 1
    from public.tenant_claude_requests q
    join public.tenant_claude_routes r on r.id = q.route_id and r.tenant_id = q.tenant_id
    join public.tenant_claude_links k on k.id = r.link_id and k.tenant_id = r.tenant_id
    where q.tenant_id = p_tenant_id
      and k.user_id = p_user_id
      and q.chat_phone is not null
      and q.expires_at > now()
      and public.carmen_normalize_staff_phone(q.chat_phone) is distinct from v_phone
  ) then
    raise exception 'own claude thread: closed while another person''s message can be answered';
  end if;
  return v_label;
end;
$function$;

REVOKE ALL ON FUNCTION public.own_claude_thread_open(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- The member's thread as their own Claude reads it, oldest first: the last p_limit messages
-- written after p_after (three days back when null).
CREATE OR REPLACE FUNCTION public.own_claude_thread_read(
  p_tenant_id uuid,
  p_user_id uuid,
  p_after timestamptz DEFAULT NULL,
  p_limit integer DEFAULT 40
)
RETURNS TABLE (created_at timestamptz, surface text, role text, content text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  perform public.own_claude_thread_open(p_tenant_id, p_user_id);
  return query
  select t.created_at, t.surface, t.role, t.content
  from public.own_claude_messages(
    p_tenant_id, p_user_id, coalesce(p_after, now() - interval '3 days'), 'infinity', p_limit
  ) with ordinality as t(id, surface, role, content, created_at, newest)
  order by t.newest desc;
end;
$function$;

REVOKE ALL ON FUNCTION public.own_claude_thread_read(uuid, uuid, timestamptz, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.own_claude_thread_read(uuid, uuid, timestamptz, integer)
  TO service_role;

-- Keeps what the member typed in Claude itself, and its answer, in their own thread. It sends
-- nothing anywhere.
CREATE OR REPLACE FUNCTION public.own_claude_thread_log(
  p_tenant_id uuid,
  p_user_id uuid,
  p_ref text,
  p_owner_text text,
  p_answer text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_label text := public.own_claude_thread_open(p_tenant_id, p_user_id);
begin
  return public.claude_log_keep(p_tenant_id, p_user_id, v_label, p_ref, p_owner_text, p_answer);
end;
$function$;

REVOKE ALL ON FUNCTION public.own_claude_thread_log(uuid, uuid, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.own_claude_thread_log(uuid, uuid, text, text, text) TO service_role;
