-- The answer to an owner's own request now comes back with `next`: what the Claude project does so
-- its main chat shows the same conversation. The request reaches one thread of the project, which
-- can't write in the main chat itself and did not remember a rule it read with the request.
--
-- Access is unchanged: the two functions keep their checks and grants (CREATE OR REPLACE), and
-- `next` holds fixed text only. Changes no row. Safe to re-run.
-- Rollback: restore the 2-argument form from 20261206190000 and the 4-argument one from
-- 20261209100000, then drop the helper.

-- {"next": ...} for the route owner's own private request (WhatsApp or the app), else {}: a group's
-- message, a meeting summary and anyone else's request never reach the owner's main chat. Another
-- phone the route allows is stored with the owner's user id too, so on WhatsApp the sender's phone
-- must be the owner's, compared as claude_project_owner_request does.
CREATE OR REPLACE FUNCTION public.claude_project_reply_next(p_request_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce((
    select jsonb_build_object('next',
      'If this was the final answer, do this now, before you end the turn: '
      || '1. Send this project''s main chat one short message (from a thread: message_coordinator) '
      || 'and ask it to post the text as it is: 📱, '
      || case when q.channel = 'whatsapp' then 'from WhatsApp' else 'from the app' end
      || ', what the owner wrote, what you answered. '
      || '2. Name in it what the owner''s words settled, so the main chat closes its card or '
      || 'thread, and close its open.<subject> with claude_project_finish.')
    from public.carmen_project_requests q
    join public.carmen_project_routes r
      on r.id = q.route_id
     and r.tenant_id = q.tenant_id
     and r.owner_user_id = q.user_id
    where q.id = p_request_id
      and q.kind = 'chat'
      and q.group_request_id is null
      and (q.channel = 'app' or (
        q.reply_whatsapp->>'is_group' = 'false'
        and q.reply_whatsapp->>'chat_id' not like '%@g.us'
        and exists (
          select 1
          from public.profiles owner_profile
          join public.campaigners owner_campaigner
            on owner_campaigner.id = owner_profile.campaigner_id
          cross join lateral (
            select
              regexp_replace(regexp_replace(regexp_replace(
                coalesce(q.reply_whatsapp->>'phone_number', ''),
                '\D', '', 'g'), '^00', ''), '^0', '972') as sender,
              regexp_replace(regexp_replace(regexp_replace(
                coalesce(owner_campaigner.phone, ''),
                '\D', '', 'g'), '^00', ''), '^0', '972') as owner
          ) phone
          where owner_profile.id = r.owner_user_id
            and phone.owner <> ''
            and phone.sender = phone.owner
        )
      ))
  ), '{}'::jsonb);
$function$;

REVOKE ALL ON FUNCTION public.claude_project_reply_next(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- As in 20261206190000_carmen_project_routes.sql, with `next` in the result.
CREATE OR REPLACE FUNCTION public.claude_project_reply(p_request_id uuid, p_content text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_tenant uuid;
  v_bearer text;
  v_project_url text;
  v_req bigint;
begin
  if coalesce(btrim(p_content), '') = '' then
    raise exception 'claude_project_reply: the answer is empty';
  end if;

  select tenant_id into v_tenant
  from public.carmen_project_requests where id = p_request_id;
  if v_tenant is null then
    raise exception 'claude_project_reply: request % not found', p_request_id;
  end if;

  select decrypted_secret into v_project_url
  from vault.decrypted_secrets where name = 'project_url' limit 1;
  -- Callers treat an error as "not delivered"; a missing secret must not look queued.
  if coalesce(v_project_url, '') = '' then
    raise exception 'claude_project_reply: vault secret project_url is missing';
  end if;

  select decrypted_secret into v_bearer
  from vault.decrypted_secrets where name = 'claude_mcp_bearer' limit 1;
  if coalesce(v_bearer, '') = '' then
    raise exception 'claude_project_reply: vault secret claude_mcp_bearer is missing';
  end if;

  select net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/carmen-project-reply',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_bearer
    ),
    body := jsonb_build_object('request_id', p_request_id::text, 'content', p_content)
  ) into v_req;

  return jsonb_build_object('queued', true, 'tenant_id', v_tenant, 'http_request_id', v_req)
    || public.claude_project_reply_next(p_request_id);
end;
$function$;

-- As in 20261209100000_claude_project_reply_voice_default.sql, with `next` in the result.
CREATE OR REPLACE FUNCTION public.claude_project_reply(
  p_request_id uuid,
  p_content text,
  p_files text[],
  p_voice boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_tenant uuid;
  v_bearer text;
  v_project_url text;
  v_req bigint;
  v_files text[] := coalesce(p_files, '{}');
  v_file text;
begin
  if coalesce(btrim(p_content), '') = '' then
    raise exception 'claude_project_reply: the answer is empty';
  end if;
  if cardinality(v_files) > 4 then
    raise exception 'claude_project_reply: at most 4 files, got %', cardinality(v_files);
  end if;
  foreach v_file in array v_files loop
    if coalesce(v_file, '') !~ '^https://\S+$' then
      raise exception 'claude_project_reply: % is not an https link without spaces', left(coalesce(v_file, 'null'), 80);
    end if;
    if char_length(v_file) > 2000 then
      raise exception 'claude_project_reply: a link is longer than 2000 characters (%…)', left(v_file, 80);
    end if;
  end loop;

  select tenant_id into v_tenant
  from public.carmen_project_requests where id = p_request_id;
  if v_tenant is null then
    raise exception 'claude_project_reply: request % not found', p_request_id;
  end if;

  select decrypted_secret into v_project_url
  from vault.decrypted_secrets where name = 'project_url' limit 1;
  if coalesce(v_project_url, '') = '' then
    raise exception 'claude_project_reply: vault secret project_url is missing';
  end if;

  select decrypted_secret into v_bearer
  from vault.decrypted_secrets where name = 'claude_mcp_bearer' limit 1;
  if coalesce(v_bearer, '') = '' then
    raise exception 'claude_project_reply: vault secret claude_mcp_bearer is missing';
  end if;

  select net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/carmen-project-reply',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_bearer
    ),
    body := jsonb_build_object(
      'request_id', p_request_id::text,
      'content', p_content,
      'files', to_jsonb(v_files),
      'voice', p_voice
    ),
    -- Downloading the files takes longer than a text answer.
    timeout_milliseconds := 60000
  ) into v_req;

  return jsonb_build_object(
    'queued', true,
    'tenant_id', v_tenant,
    'files', cardinality(v_files),
    'voice', p_voice,
    'http_request_id', v_req
  ) || public.claude_project_reply_next(p_request_id);
end;
$function$;
