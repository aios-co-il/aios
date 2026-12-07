-- aios#1624: a Claude project can send files back with its answer. claude_project_reply gains
-- a third argument, p_files: up to 4 https links (a picture, a voice note, a video or a PDF).
-- carmen-project-reply downloads each one, keeps a copy in the private carmen-media bucket and
-- shows it under the answer in the chat; WhatsApp gets a link to each copy. The 2-argument
-- function stays for projects that send text only. Service role only. Changes no existing row.
-- Safe to re-run.

CREATE OR REPLACE FUNCTION public.claude_project_reply(
  p_request_id uuid,
  p_content text,
  p_files text[]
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
    if coalesce(v_file, '') !~ '^https://[^\s]{1,2000}$' then
      raise exception 'claude_project_reply: % is not an https link', left(coalesce(v_file, 'null'), 80);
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
      'files', to_jsonb(v_files)
    ),
    -- Downloading the files takes longer than a text answer.
    timeout_milliseconds := 60000
  ) into v_req;

  return jsonb_build_object(
    'queued', true,
    'tenant_id', v_tenant,
    'files', cardinality(v_files),
    'http_request_id', v_req
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_reply(uuid, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_reply(uuid, text, text[]) TO service_role;
