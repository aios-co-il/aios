-- aios#1671: a Claude project's answer to a question asked in a voice call reached the
-- conversation (carmen-project-reply appends it to ai_conversations.messages with channel
-- 'claude'), but the app's end-of-call save replaced the messages with the phone's transcript,
-- which never held it, so the answer was lost. The save now keeps those answers, and the app
-- reads new ones during the call to speak them.

-- Saves the transcript of the caller's voice call in p_tenant_id (a tenant they belong to):
-- a new titled conversation, or the messages of their own p_conversation_id, keeping the
-- project answers (channel 'claude') already there that the transcript does not hold.
CREATE OR REPLACE FUNCTION public.carmen_save_voice_conversation(
  p_tenant_id uuid,
  p_messages jsonb,
  p_title text DEFAULT NULL,
  p_conversation_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_user IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF jsonb_typeof(p_messages) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: messages must be a JSON array'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF jsonb_array_length(p_messages) > 2000 OR octet_length(p_messages::text) > 2000000 THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: more than 2000 messages or 2 MB'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF char_length(p_title) > 200 THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: title longer than 200 characters'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_conversation_id IS NULL THEN
    INSERT INTO public.ai_conversations (user_id, tenant_id, title, messages)
    VALUES (v_user, p_tenant_id, p_title, p_messages)
    RETURNING id INTO v_id;
    RETURN v_id;
  END IF;

  UPDATE public.ai_conversations c
  SET messages = p_messages || COALESCE((
    SELECT jsonb_agg(kept.message ORDER BY kept.position)
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(c.messages) = 'array' THEN c.messages ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS kept(message, position)
    WHERE kept.message->>'channel' = 'claude'
      AND NOT EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_messages) AS said(message)
        WHERE said.message->>'content' = kept.message->>'content'
      )
  ), '[]'::jsonb)
  WHERE c.id = p_conversation_id
    AND c.user_id = v_user
    AND c.tenant_id = p_tenant_id
  RETURNING c.id INTO v_id;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'carmen_save_voice_conversation: conversation % not found', p_conversation_id
      USING ERRCODE = 'no_data_found';
  END IF;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_save_voice_conversation(uuid, jsonb, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_save_voice_conversation(uuid, jsonb, text, uuid)
  TO authenticated;

-- The Claude project answers (carmen-project-reply) written after p_after to the caller's own
-- conversation p_conversation_id in p_tenant_id, oldest first, at most 10: the app polls it
-- during a voice call. A member of another organization, or another user's conversation,
-- reads nothing.
CREATE OR REPLACE FUNCTION public.carmen_project_replies(
  p_tenant_id uuid,
  p_conversation_id uuid,
  p_after timestamptz
)
RETURNS TABLE (id uuid, content text, project_label text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.user_is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'carmen_project_replies: not a member of tenant %', p_tenant_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN QUERY
  SELECT m.id, m.content, m.metadata->>'project_label', m.created_at
  FROM public.ai_conversation_messages m
  JOIN public.ai_conversations c
    ON c.id = m.conversation_id
   AND c.tenant_id = m.tenant_id
  WHERE m.tenant_id = p_tenant_id
    AND m.conversation_id = p_conversation_id
    AND c.user_id = auth.uid()
    AND m.channel = 'claude'
    AND m.metadata ? 'project_request_id'
    AND m.created_at > p_after
  ORDER BY m.created_at
  LIMIT 10;
END;
$$;

REVOKE ALL ON FUNCTION public.carmen_project_replies(uuid, uuid, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_project_replies(uuid, uuid, timestamptz)
  TO authenticated;

-- claude_project_reply with files failed on every call: its link check '^https://[^\s]{1,2000}$'
-- uses a repetition bound over PostgreSQL's limit of 255, so the regex itself raised "invalid
-- repetition count(s)" before any link was read. The check now tests the pattern and the
-- length apart, and says which rule a link broke. The body is otherwise unchanged.
-- Sends a project's answer, with up to 4 https file links, through carmen-project-reply.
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
