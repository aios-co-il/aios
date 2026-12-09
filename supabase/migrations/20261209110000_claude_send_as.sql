-- Claude sends WhatsApp in a person's own name (aios#1711): from the line
-- named for that sender (David's personal phone), only to recipients on that
-- sender's approved list, at most 30 sends an hour, and never the same text
-- to the same chat twice within 10 minutes. claude_send_as_david() queues the
-- send and calls the claude-send-as edge function, which sends through the
-- line's own sender function (send-manus-wa-message on the gateway, or
-- send-green-api-message until the line moves) and records the outcome here.
-- The sender function writes the chat_messages row. Moving the sender to
-- another line is one UPDATE of claude_send_as_lines; the RPC stays.

-- ── Lines ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.claude_send_as_lines (
  sender_key text PRIMARY KEY CHECK (sender_key ~ '^[a-z][a-z0-9_]{1,30}$'),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES public.tenant_integrations (id) ON DELETE RESTRICT,
  sender_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  hourly_limit integer NOT NULL DEFAULT 30 CHECK (hourly_limit BETWEEN 1 AND 200),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.claude_send_as_lines IS
  'The WhatsApp line Claude sends from in a person''s name (claude_send_as_david). Service role only.';

ALTER TABLE public.claude_send_as_lines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.claude_send_as_lines FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.claude_send_as_lines TO service_role;

-- ── Approved recipients ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.claude_send_as_recipients (
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  sender_key text NOT NULL REFERENCES public.claude_send_as_lines (sender_key) ON DELETE CASCADE,
  -- Digits of a phone (972…) or a group id ending in @g.us (claude_send_as_chat_id).
  chat_id text NOT NULL CHECK (chat_id ~ '^([0-9]{9,15}|[0-9-]{10,40}@g\.us)$'),
  label text,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, sender_key, chat_id)
);

COMMENT ON TABLE public.claude_send_as_recipients IS
  'Chats Claude may message in the sender''s name. Rows are added only with the sender''s approval. Service role only.';

ALTER TABLE public.claude_send_as_recipients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.claude_send_as_recipients FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.claude_send_as_recipients TO service_role;

-- ── Send log ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.claude_send_as_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  sender_key text NOT NULL REFERENCES public.claude_send_as_lines (sender_key) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES public.tenant_integrations (id) ON DELETE CASCADE,
  chat_id text NOT NULL,
  content text NOT NULL,
  files text[] NOT NULL DEFAULT '{}',
  content_hash text NOT NULL,
  requested_by text,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'sending', 'sent', 'failed', 'unknown')),
  provider_message_id text,
  error text,
  request_id bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.claude_send_as_log IS
  'Every claude_send_as_david send and its outcome (claude-send-as). unknown = the line did not confirm; never resent. Service role only.';

CREATE INDEX IF NOT EXISTS claude_send_as_log_recent_idx
  ON public.claude_send_as_log (tenant_id, sender_key, created_at DESC);

ALTER TABLE public.claude_send_as_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.claude_send_as_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.claude_send_as_log TO service_role;

-- ── Helpers ──────────────────────────────────────────────────────────────
-- A recipient as stored in the approved list: a group id as given (lower case), or a phone's digits with a leading 0 read as Israel (972).
CREATE OR REPLACE FUNCTION public.claude_send_as_chat_id(p_recipient text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE
    WHEN lower(btrim(coalesce(p_recipient, ''))) LIKE '%@g.us'
      THEN lower(btrim(p_recipient))
    WHEN regexp_replace(coalesce(p_recipient, ''), '\D', '', 'g') ~ '^0[0-9]{8,9}$'
      THEN '972' || substr(regexp_replace(p_recipient, '\D', '', 'g'), 2)
    ELSE nullif(regexp_replace(coalesce(p_recipient, ''), '\D', '', 'g'), '')
  END;
$$;

REVOKE ALL ON FUNCTION public.claude_send_as_chat_id(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_send_as_chat_id(text) TO service_role;

-- ── Send ─────────────────────────────────────────────────────────────────
-- Queues one send in p_sender's name after the list, rate and duplicate checks, and calls claude-send-as; raises on a refusal.
CREATE OR REPLACE FUNCTION public.claude_send_as(
  p_sender text,
  p_recipient text,
  p_content text,
  p_files text[] DEFAULT NULL,
  p_requested_by text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $$
DECLARE
  v_line public.claude_send_as_lines%ROWTYPE;
  v_chat text := public.claude_send_as_chat_id(p_recipient);
  v_files text[] := coalesce(p_files, '{}');
  v_hash text;
  v_dup uuid;
  v_recent integer;
  v_log uuid;
  v_project_url text;
  v_bearer text;
  v_req bigint;
BEGIN
  SELECT * INTO v_line FROM public.claude_send_as_lines WHERE sender_key = p_sender;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claude_send_as: no line is set for sender %', p_sender;
  END IF;

  IF coalesce(btrim(p_content), '') = '' AND cardinality(v_files) = 0 THEN
    RAISE EXCEPTION 'claude_send_as: nothing to send';
  END IF;

  IF EXISTS (SELECT 1 FROM unnest(v_files) AS f WHERE f !~ '^https://') THEN
    RAISE EXCEPTION 'claude_send_as: files must be https URLs';
  END IF;

  IF v_chat IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.claude_send_as_recipients AS r
    WHERE r.tenant_id = v_line.tenant_id
      AND r.sender_key = v_line.sender_key
      AND r.chat_id = v_chat
  ) THEN
    RAISE EXCEPTION 'claude_send_as: % is not on the approved recipients of %', coalesce(v_chat, p_recipient), p_sender;
  END IF;

  -- One send at a time per sender, so the rate and duplicate checks see each other.
  PERFORM pg_advisory_xact_lock(hashtext('claude_send_as:' || v_line.sender_key));

  v_hash := md5(coalesce(p_content, '') || E'\x1f' || array_to_string(v_files, E'\x1f'));

  SELECT l.id INTO v_dup
  FROM public.claude_send_as_log AS l
  WHERE l.tenant_id = v_line.tenant_id
    AND l.sender_key = v_line.sender_key
    AND l.chat_id = v_chat
    AND l.content_hash = v_hash
    AND l.status <> 'failed'
    AND l.created_at > now() - interval '10 minutes'
  ORDER BY l.created_at DESC
  LIMIT 1;

  IF v_dup IS NOT NULL THEN
    RAISE NOTICE 'claude_send_as: duplicate of % within 10 minutes, not sent', v_dup;
    RETURN jsonb_build_object('status', 'duplicate', 'log_id', v_dup);
  END IF;

  SELECT count(*) INTO v_recent
  FROM public.claude_send_as_log AS l
  WHERE l.tenant_id = v_line.tenant_id
    AND l.sender_key = v_line.sender_key
    AND l.status <> 'failed'
    AND l.created_at > now() - interval '1 hour';

  IF v_recent >= v_line.hourly_limit THEN
    RAISE EXCEPTION 'claude_send_as: % already sent % messages in the last hour (limit %)', p_sender, v_recent, v_line.hourly_limit;
  END IF;

  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets WHERE name = 'project_url' LIMIT 1;
  IF coalesce(v_project_url, '') = '' THEN
    RAISE EXCEPTION 'claude_send_as: vault secret project_url is missing';
  END IF;

  SELECT decrypted_secret INTO v_bearer
  FROM vault.decrypted_secrets WHERE name = 'claude_mcp_bearer' LIMIT 1;
  IF coalesce(v_bearer, '') = '' THEN
    RAISE EXCEPTION 'claude_send_as: vault secret claude_mcp_bearer is missing';
  END IF;

  INSERT INTO public.claude_send_as_log (
    tenant_id, sender_key, integration_id, chat_id, content, files, content_hash, requested_by
  ) VALUES (
    v_line.tenant_id, v_line.sender_key, v_line.integration_id, v_chat,
    coalesce(p_content, ''), v_files, v_hash, p_requested_by
  ) RETURNING id INTO v_log;

  SELECT net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/claude-send-as',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_bearer
    ),
    body := jsonb_build_object('log_id', v_log)
  ) INTO v_req;

  UPDATE public.claude_send_as_log SET request_id = v_req WHERE id = v_log;

  RETURN jsonb_build_object('status', 'queued', 'log_id', v_log, 'chat_id', v_chat);
END;
$$;

REVOKE ALL ON FUNCTION public.claude_send_as(text, text, text, text[], text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_send_as(text, text, text, text[], text) TO service_role;

-- David's own WhatsApp number: claude_send_as for sender 'david'.
CREATE OR REPLACE FUNCTION public.claude_send_as_david(
  p_recipient text,
  p_content text,
  p_files text[] DEFAULT NULL,
  p_requested_by text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $$
  SELECT public.claude_send_as('david', p_recipient, p_content, p_files, p_requested_by);
$$;

REVOKE ALL ON FUNCTION public.claude_send_as_david(text, text, text[], text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_send_as_david(text, text, text[], text) TO service_role;

-- A send's outcome: status, the line's message id, and the reason when it failed.
CREATE OR REPLACE FUNCTION public.claude_send_as_status(p_log_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $$
  SELECT jsonb_build_object(
    'log_id', l.id,
    'status', l.status,
    'chat_id', l.chat_id,
    'provider_message_id', l.provider_message_id,
    'error', l.error,
    'created_at', l.created_at,
    'updated_at', l.updated_at
  )
  FROM public.claude_send_as_log AS l
  WHERE l.id = p_log_id;
$$;

REVOKE ALL ON FUNCTION public.claude_send_as_status(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_send_as_status(uuid) TO service_role;

-- ── David's line ─────────────────────────────────────────────────────────
-- Production only (the line exists nowhere else): David's personal phone, on
-- Green API until it moves to the gateway. No recipient is approved here, so
-- nothing can be sent until David approves the first ones.
INSERT INTO public.claude_send_as_lines (sender_key, tenant_id, integration_id, sender_user_id)
SELECT 'david', ti.tenant_id, ti.id, ti.user_id
FROM public.tenant_integrations AS ti
WHERE ti.id = 'a56a93dc-3ad3-4c92-9184-ecd45c740642'
  AND ti.user_id IS NOT NULL
ON CONFLICT (sender_key) DO NOTHING;
