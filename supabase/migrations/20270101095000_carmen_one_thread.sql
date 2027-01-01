-- One running conversation with a Claude project (David's Lilo) on every channel. WhatsApp, the
-- app's typed chat and its calls are kept in separate conversations of the same user, and what
-- is typed in Claude is not kept at all, so nobody could see in one place where things stopped.
--
-- 1. A trigger stamps each message of ai_conversations.messages with `at`, the time it was first
--    saved. Those messages had no time, so they could not be put in order with the others.
-- 2. carmen_project_thread gives the signed-in owner of a route the merged thread.
-- 3. claude_project_thread gives the same thread to that Claude project, and claude_project_log
--    keeps there what its owner wrote in Claude (service role only, like claude_project_remember).
--    It is kept in the owner's own ai_conversations row.
--
-- Access is unchanged: no policy or grant on a table changes, and every function reads only the
-- route owner's own conversations in the route's organization. A bound group's messages are kept
-- in the same WhatsApp conversation and are left out.
-- Rollback: drop the trigger and the functions below; a leftover `at` key is ignored by readers.

-- The messages of p_new with `at` on each: the time it had in p_old, else now, whatever time the
-- sender wrote. A message of
-- p_old saved before this migration has no time and stays without one, so it is never shown as
-- new. The two lists are walked together, since a save may drop the oldest and adds at the end.
CREATE OR REPLACE FUNCTION public.ai_conversation_stamp_messages(p_old jsonb, p_new jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_old jsonb[] := '{}';
  v_new jsonb[];
  v_from integer := 1;
  v_found integer;
  v_at text;
  v_next text;
  v_now text := to_jsonb(now()) #>> '{}';
begin
  if jsonb_typeof(p_new) is distinct from 'array' then
    return p_new;
  end if;
  if jsonb_typeof(p_old) = 'array' then
    select coalesce(array_agg(e order by n), '{}') into v_old
    from jsonb_array_elements(p_old) with ordinality as o(e, n);
  end if;
  select coalesce(array_agg(e order by n), '{}') into v_new
  from jsonb_array_elements(p_new) with ordinality as o(e, n);

  for i in 1..cardinality(v_new) loop
    continue when jsonb_typeof(v_new[i]) <> 'object';
    v_found := null;
    for j in v_from..cardinality(v_old) loop
      if v_old[j]->>'role' is not distinct from v_new[i]->>'role'
        and v_old[j]->>'content' is not distinct from v_new[i]->>'content' then
        v_found := j;
        exit;
      end if;
    end loop;

    if v_found is null then
      v_new[i] := v_new[i] || jsonb_build_object('at', v_now);
    else
      v_from := v_found + 1;
      v_at := v_old[v_found]->>'at';
      v_new[i] := case
        when v_at is null then v_new[i] - 'at'
        else v_new[i] || jsonb_build_object('at', v_at)
      end;
    end if;
  end loop;

  -- A message changed in the middle is not later than the one after it.
  for i in reverse cardinality(v_new)..1 loop
    continue when jsonb_typeof(v_new[i]) <> 'object';
    v_at := v_new[i]->>'at';
    if v_at is not null and v_next is not null and v_at::timestamptz > v_next::timestamptz then
      v_new[i] := v_new[i] || jsonb_build_object('at', v_next);
    end if;
    v_next := coalesce(v_new[i]->>'at', v_next);
  end loop;

  return to_jsonb(v_new);
end;
$function$;

REVOKE ALL ON FUNCTION public.ai_conversation_stamp_messages(jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;

-- Stamps the messages of a saved conversation. Never blocks a save: on an error the messages are
-- kept as sent.
CREATE OR REPLACE FUNCTION public.ai_conversations_stamp_messages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if TG_OP = 'INSERT' then
    NEW.messages := public.ai_conversation_stamp_messages(null, NEW.messages);
  elsif NEW.messages is distinct from OLD.messages then
    NEW.messages := public.ai_conversation_stamp_messages(OLD.messages, NEW.messages);
  end if;
  return NEW;
exception when others then
  raise warning 'ai_conversations_stamp_messages: % kept without times: %', NEW.id, SQLERRM;
  return NEW;
end;
$function$;

REVOKE ALL ON FUNCTION public.ai_conversations_stamp_messages() FROM PUBLIC, anon, authenticated;

-- The WhatsApp conversations keep each message in ai_conversation_messages, with its time, and
-- claude_project_log writes the time itself, so both are left alone.
DROP TRIGGER IF EXISTS ai_conversations_stamp_messages ON public.ai_conversations;
CREATE TRIGGER ai_conversations_stamp_messages
  BEFORE INSERT OR UPDATE OF messages ON public.ai_conversations
  FOR EACH ROW
  WHEN (NEW.title IS NULL OR (NEW.title NOT LIKE 'WhatsApp · %' AND NEW.title NOT LIKE 'Claude · %'))
  EXECUTE FUNCTION public.ai_conversations_stamp_messages();

CREATE INDEX IF NOT EXISTS carmen_project_requests_conversation_idx
  ON public.carmen_project_requests (conversation_id);

-- One route's thread with its owner, newest first: the private WhatsApp chat, what was logged
-- from Claude, and the app's chats and calls of the last 30 days that belong to the route (one
-- that asked it, or for the default route one that asked no project). Internal to the two
-- functions below, which decide who may read the route.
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
    select c.id, c.title, c.messages, c.created_at, c.updated_at, c.routing_mode,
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
    select kept.id || ':' || said.position as id,
      kept.id as conversation_id,
      kept.created_at as opened_at,
      case
        when kept.is_claude then 'claude'
        when kept.title like 'שיחה קולית%' then 'call'
        else 'app'
      end as surface,
      said.message->>'role' as role,
      -- The app opens a typed message with the project's word so the server routes it.
      case
        when said.message->>'role' = 'user'
          and starts_with(said.message->>'content', route.trigger_word || ' ')
        then substr(said.message->>'content', char_length(route.trigger_word) + 2)
        else said.message->>'content'
      end as content,
      -- A message saved before times were kept is dated at its conversation's start.
      coalesce((said.message->>'at')::timestamptz, kept.created_at) as created_at,
      said.position
    from kept
    join route on true
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(kept.messages) = 'array' then kept.messages else '[]'::jsonb end
    ) with ordinality as said(message, position)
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
  -- A new app conversation starts with a copy of what was said before it, a call included. The
  -- copy is left out: the same words in a call or in an earlier conversation, close in time or
  -- too long to be said twice.
  in_lists_once as (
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
      )
  ),
  every_message as (
    select * from in_whatsapp
    union all
    select * from in_lists_once o
    where o.created_at > p_after and o.created_at < p_before
  )
  select e.id, e.surface, e.role, e.content, e.created_at
  from every_message e
  where e.role in ('user', 'assistant')
    and btrim(coalesce(e.content, '')) <> ''
    -- An answer that ends with "Passed on to …" is not one; the project's own is in the thread.
    and not (
      e.role = 'assistant'
      and e.content ~ '(^|\n\n)(\S+ )?העברתי ל[^\n]+ התשובה ת(גיע לכאן|ופיע כאן)\.\s*$'
    )
  order by e.created_at desc, e.position desc, e.id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$function$;

REVOKE ALL ON FUNCTION public.carmen_route_thread(uuid, timestamptz, timestamptz, integer)
  FROM PUBLIC, anon, authenticated, service_role;

-- The signed-in owner's thread with their project, newest first. Anyone else, a super admin
-- included, is refused.
CREATE OR REPLACE FUNCTION public.carmen_project_thread(
  p_route_id uuid,
  p_before timestamptz DEFAULT NULL,
  p_limit integer DEFAULT 60
)
RETURNS TABLE (id text, surface text, role text, content text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.carmen_project_routes r
    where r.id = p_route_id
      and r.owner_user_id = auth.uid()
      and public.user_is_tenant_member(r.tenant_id)
  ) then
    raise exception 'carmen_project_thread: not the owner of route %', p_route_id
      using errcode = 'insufficient_privilege';
  end if;

  return query
  select * from public.carmen_route_thread(
    p_route_id, '-infinity', coalesce(p_before, 'infinity'), p_limit
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.carmen_project_thread(uuid, timestamptz, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_project_thread(uuid, timestamptz, integer) TO authenticated;

-- The active chat route of a Claude project; refuses a bad id, no route, and more than one owner,
-- so one owner's words never reach another's thread. Internal to the two functions below.
CREATE OR REPLACE FUNCTION public.claude_project_chat_route(p_project_id text)
RETURNS public.carmen_project_routes
LANGUAGE plpgsql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_routes public.carmen_project_routes[];
begin
  if coalesce(p_project_id, '') !~ '^chan_[A-Za-z0-9]+$' then
    raise exception 'claude project thread: % is not a project id', p_project_id;
  end if;

  select array_agg(r order by r.is_default desc, r.created_at) into v_routes
  from public.carmen_project_routes r
  where r.claude_project_id = p_project_id and r.active and r.purpose = 'chat';
  if v_routes is null then
    raise exception 'claude project thread: no active route has project %', p_project_id;
  end if;
  if exists (
    select 1 from unnest(v_routes) r
    where (r.tenant_id, r.owner_user_id) <> (v_routes[1].tenant_id, v_routes[1].owner_user_id)
  ) then
    raise exception 'claude project thread: project % has more than one owner', p_project_id;
  end if;

  return v_routes[1];
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_chat_route(text)
  FROM PUBLIC, anon, authenticated, service_role;

-- The owner's thread as their Claude project reads it, oldest first: the last p_limit messages
-- written after p_after.
CREATE OR REPLACE FUNCTION public.claude_project_thread(
  p_project_id text,
  p_after timestamptz DEFAULT NULL,
  p_limit integer DEFAULT 40
)
RETURNS TABLE (created_at timestamptz, surface text, role text, content text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_route public.carmen_project_routes := public.claude_project_chat_route(p_project_id);
begin
  return query
  select t.created_at, t.surface, t.role, t.content
  from public.carmen_route_thread(
    v_route.id, coalesce(p_after, now() - interval '3 days'), 'infinity', p_limit
  ) with ordinality as t(id, surface, role, content, created_at, newest)
  order by t.newest desc;
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_thread(text, timestamptz, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_thread(text, timestamptz, integer) TO service_role;

-- Keeps what the owner wrote in Claude and the project's answer in the owner's thread. It sends
-- nothing anywhere. Either text may be null. The same p_ref is kept once, so a retry is safe.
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
  v_title text := 'Claude · ' || v_route.label;
  v_conversation uuid;
  v_messages jsonb;
  v_added jsonb;
  v_now timestamptz := clock_timestamp();
begin
  if coalesce(p_ref, '') !~ '^[A-Za-z0-9_.:-]{1,120}$' then
    raise exception 'claude_project_log: ref must be 1-120 of A-Z a-z 0-9 _ . : -';
  end if;
  if btrim(coalesce(p_owner_text, '') || coalesce(p_answer, '')) = '' then
    raise exception 'claude_project_log: nothing to keep';
  end if;
  if char_length(coalesce(p_owner_text, '')) > 8000 or char_length(coalesce(p_answer, '')) > 8000 then
    raise exception 'claude_project_log: a text is longer than 8000 characters';
  end if;

  -- One conversation per owner and project, also when two answers are kept at once.
  perform pg_advisory_xact_lock(hashtextextended('claude_project_log:' || v_route.id, 0));
  select c.id, c.messages into v_conversation, v_messages
  from public.ai_conversations c
  where c.tenant_id = v_route.tenant_id
    and c.user_id = v_route.owner_user_id
    and c.title = v_title
  order by c.updated_at desc
  limit 1;
  if v_conversation is null then
    insert into public.ai_conversations (tenant_id, user_id, title, messages)
    values (v_route.tenant_id, v_route.owner_user_id, v_title, '[]'::jsonb)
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
  where c.id = v_conversation and c.tenant_id = v_route.tenant_id;
  return jsonb_build_object('saved', jsonb_array_length(v_added));
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_log(text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_log(text, text, text, text) TO service_role;
