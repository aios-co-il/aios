-- Claude projects send voice notes as text (David, 2026-12-09): the project passes its answer
-- with p_voice = true and carmen-project-reply speaks it on the server (ogg/opus, kept in the
-- private carmen-media bucket) and sends it as a WhatsApp voice note. claude_project_notify lets
-- a project write to the route's owner without a new request: it answers the latest private
-- WhatsApp request of that route sent from the owner's own phone (their campaigner phone, compared in full), so a
-- request from another allowed phone is never the target. Service role only. Changes no existing
-- row. Safe to re-run.

-- Sends the answer (text, up to 4 file links, optionally spoken) to the request's conversation and chat.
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
      'voice', coalesce(p_voice, false)
    ),
    -- Downloading the files takes longer than a text answer.
    timeout_milliseconds := 60000
  ) into v_req;

  return jsonb_build_object(
    'queued', true,
    'tenant_id', v_tenant,
    'files', cardinality(v_files),
    'voice', coalesce(p_voice, false),
    'http_request_id', v_req
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_reply(uuid, text, text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_reply(uuid, text, text[], boolean) TO service_role;

-- The 3-argument form stays for projects that never speak: the same send without voice.
CREATE OR REPLACE FUNCTION public.claude_project_reply(
  p_request_id uuid,
  p_content text,
  p_files text[]
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  select public.claude_project_reply(p_request_id, p_content, p_files, false);
$function$;

REVOKE ALL ON FUNCTION public.claude_project_reply(uuid, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_reply(uuid, text, text[]) TO service_role;

-- The owner's latest private WhatsApp request of the route: its chat phone is the owner's
-- campaigner phone, both in full international form that keeps foreign country codes (digits,
-- a leading 00 dropped, a local leading 0 read as 972), so a request from another allowed phone,
-- Israeli or foreign, is never chosen. Null when there is none.
CREATE OR REPLACE FUNCTION public.claude_project_owner_request(p_route_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  select req.id
  from public.carmen_project_requests req
  join public.carmen_project_routes route
    on route.id = req.route_id
   and route.tenant_id = req.tenant_id
   and route.owner_user_id = req.user_id
  join public.profiles owner_profile on owner_profile.id = route.owner_user_id
  join public.campaigners owner_campaigner on owner_campaigner.id = owner_profile.campaigner_id
  cross join lateral (
    select
      regexp_replace(regexp_replace(regexp_replace(coalesce(req.reply_whatsapp->>'phone_number', ''),
        '\D', '', 'g'), '^00', ''), '^0', '972') as sender,
      regexp_replace(regexp_replace(regexp_replace(coalesce(owner_campaigner.phone, ''),
        '\D', '', 'g'), '^00', ''), '^0', '972') as owner
  ) phone
  where req.route_id = p_route_id
    and route.active
    and req.channel = 'whatsapp'
    and req.reply_whatsapp->>'is_group' = 'false'
    and phone.owner <> ''
    and phone.sender = phone.owner
  order by req.created_at desc
  limit 1;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_owner_request(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_owner_request(uuid) TO service_role;

-- Writes to the route's owner on their own WhatsApp chat: answers their latest private request.
CREATE OR REPLACE FUNCTION public.claude_project_notify(
  p_route_id uuid,
  p_content text,
  p_voice boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_request uuid := public.claude_project_owner_request(p_route_id);
begin
  if v_request is null then
    raise exception 'claude_project_notify: route % has no WhatsApp request from its owner''s own phone yet', p_route_id;
  end if;

  return public.claude_project_reply(v_request, p_content, '{}'::text[], coalesce(p_voice, false));
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_notify(uuid, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_notify(uuid, text, boolean) TO service_role;
