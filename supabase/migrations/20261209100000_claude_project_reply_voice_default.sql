-- A WhatsApp voice note gets a spoken answer by default (David, 2026-12-09): a request the user
-- sent as a voice note is marked in reply_whatsapp.voice_note, and carmen-project-reply speaks
-- the answer unless the project said otherwise. So claude_project_reply now passes p_voice
-- through unchanged (null = not said) instead of turning it into false, and the 3-argument
-- form says nothing about voice. Changes no row. Safe to re-run.

-- Sends the answer (text, up to 4 file links, spoken when p_voice is true, or by default for a
-- voice-note request when p_voice is null) to the request's conversation and chat.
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
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_reply(uuid, text, text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_reply(uuid, text, text[], boolean) TO service_role;

-- The 3-argument form leaves voice unsaid, so a voice-note request is still answered by voice.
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
  select public.claude_project_reply(p_request_id, p_content, p_files, null::boolean);
$function$;

REVOKE ALL ON FUNCTION public.claude_project_reply(uuid, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_reply(uuid, text, text[]) TO service_role;
