-- WhatsApp groups answered by a Claude connection of their own. Everyone in a group reads the
-- answer, so the session that writes it gets only what the group may see: each group message
-- starts one run of the org's group routine, and the run's only way into AIOS is a one-time key
-- tied to that message's group (edge function claude-group-mcp).
--
-- claude_group_connections:  one routine per org. Its fire URL and token stay in Vault.
-- claude_group_chats:        the groups it answers.
-- claude_group_requests:     one row per message that started a run, with the key's SHA-256.
--
-- claude_group_connection_save: an org admin saves the routine.
-- claude_group_chat_set:        an org admin adds or removes a group. A group a project route
--                               lists moves here only when the caller owns that route.
-- claude_group_chat_claim:      service role, for a group its project's owner names.
-- claude_group_fire:            service role, opens a request and starts the run.
-- claude_group_request_chat:    service role, the group a request's key opens.
-- claude_group_request_reply:   service role, the same and counts one answer.
-- claude_group_request_work:    service role, the same and counts one hand-off to the project that
--                               does the group's work.
--
-- A group moved from a project keeps it as the group's work project: the run may hand it the
-- group's message, and carmen-project-reply checks the project's answer before the group sees it
-- (carmen_project_requests.group_request_id marks such a request).
--
-- Nothing changes for an org until an admin saves its group connection: its projects keep their
-- groups and take new ones. From then on carmen_project_routes takes no new group of that org
-- (trg_carmen_project_routes_no_new_groups), since those sessions also serve their owner's private
-- requests. Groups already listed stay until they are moved, and can be removed.
--
-- Triggers fired: none on existing rows. Safe to re-run.
-- Rollback: DROP TRIGGER trg_carmen_project_routes_no_new_groups ON public.carmen_project_routes;
-- a moved group is added back to its route's allowed_groups.

-- ── Tables ─────────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.claude_group_connections (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- Vault secret names; the URL and token themselves never enter a table.
  fire_url_secret text NOT NULL,
  fire_token_secret text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  saved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.claude_group_chats (
  tenant_id uuid NOT NULL REFERENCES public.claude_group_connections(tenant_id) ON DELETE CASCADE,
  group_chat_id text NOT NULL CHECK (group_chat_id ~ '^[0-9-]+@g\.us$'),
  -- The project that does this group's work; NULL when the group only gets answers.
  work_route_id uuid REFERENCES public.carmen_project_routes(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, group_chat_id)
);

CREATE TABLE IF NOT EXISTS public.claude_group_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  group_chat_id text NOT NULL CHECK (group_chat_id ~ '^[0-9-]+@g\.us$'),
  -- Where the answer goes (wa_notify): this group, through the line the message arrived on.
  reply_whatsapp jsonb NOT NULL,
  -- The message that started the run, as it was written.
  message text NOT NULL,
  reply_key_hash text NOT NULL CHECK (reply_key_hash ~ '^[0-9a-f]{64}$'),
  fire_log_id uuid REFERENCES public.claude_fire_log(id) ON DELETE SET NULL,
  replies integer NOT NULL DEFAULT 0,
  hand_offs integer NOT NULL DEFAULT 0,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 hours',
  CONSTRAINT claude_group_requests_same_group_chk CHECK (
    reply_whatsapp ->> 'chat_id' = group_chat_id
    AND reply_whatsapp ->> 'tenant_id' = tenant_id::text
  )
);

CREATE INDEX IF NOT EXISTS claude_group_requests_tenant_created_idx
  ON public.claude_group_requests (tenant_id, created_at DESC);

-- A project's request that came from a group's run: its answer is checked before the group sees it.
ALTER TABLE public.carmen_project_requests
  ADD COLUMN IF NOT EXISTS group_request_id uuid REFERENCES public.claude_group_requests(id);

CREATE INDEX IF NOT EXISTS carmen_project_requests_group_request_idx
  ON public.carmen_project_requests (group_request_id)
  WHERE group_request_id IS NOT NULL;

COMMENT ON COLUMN public.carmen_project_requests.group_request_id IS
  'Set when a group''s run handed the work over; the answer is then checked before the group sees it.';

COMMENT ON TABLE public.claude_group_connections IS
  'The Claude routine that answers an org''s WhatsApp groups, apart from its members'' own projects.';
COMMENT ON TABLE public.claude_group_chats IS
  'WhatsApp groups (…@g.us) answered by the org''s group connection.';
COMMENT ON TABLE public.claude_group_requests IS
  'Group messages that started a run of the group connection, and the key each run works with.';

ALTER TABLE public.claude_group_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claude_group_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claude_group_requests ENABLE ROW LEVEL SECURITY;

-- An org admin sees that the connection exists; only the functions below write it.
DROP POLICY IF EXISTS claude_group_connections_admin_read ON public.claude_group_connections;
CREATE POLICY claude_group_connections_admin_read
  ON public.claude_group_connections
  FOR SELECT TO authenticated
  USING (public.caller_is_tenant_admin(tenant_id));

-- An org admin sees which groups it answers.
DROP POLICY IF EXISTS claude_group_chats_admin_read ON public.claude_group_chats;
CREATE POLICY claude_group_chats_admin_read
  ON public.claude_group_chats
  FOR SELECT TO authenticated
  USING (public.caller_is_tenant_admin(tenant_id));

REVOKE ALL ON TABLE public.claude_group_connections, public.claude_group_chats, public.claude_group_requests
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.claude_group_connections, public.claude_group_chats TO authenticated;
GRANT ALL ON TABLE public.claude_group_connections, public.claude_group_chats, public.claude_group_requests
  TO service_role;

-- ── Setup, by an org admin ─────────────────────────────────────────────────────────────────

-- Saves the fire URL and token of the org's group routine. The token is never returned.
CREATE OR REPLACE FUNCTION public.claude_group_connection_save(
  p_tenant_id uuid,
  p_fire_url text,
  p_fire_token text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_url text := btrim(coalesce(p_fire_url, ''));
  v_token text := btrim(coalesce(p_fire_token, ''));
  v_url_name text := 'claude_fire_url_group_' || replace(p_tenant_id::text, '-', '');
  v_token_name text := 'claude_fire_token_group_' || replace(p_tenant_id::text, '-', '');
  v_secret_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.caller_is_tenant_admin(p_tenant_id) THEN
    RAISE EXCEPTION 'claude_group_connection_save: only an org admin can connect the groups';
  END IF;
  IF v_url !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]+/fire$' THEN
    RAISE EXCEPTION 'claude_group_connection_save: the URL is not a Claude routine fire URL';
  END IF;
  IF char_length(v_token) NOT BETWEEN 20 AND 1024 OR v_token ~ '\s' THEN
    RAISE EXCEPTION 'claude_group_connection_save: the token does not look like a routine token';
  END IF;

  SELECT id INTO v_secret_id FROM vault.secrets WHERE name = v_url_name;
  IF v_secret_id IS NULL THEN
    PERFORM vault.create_secret(v_url, v_url_name, 'WhatsApp groups: Claude routine fire URL');
  ELSE
    PERFORM vault.update_secret(v_secret_id, v_url);
  END IF;

  v_secret_id := NULL;
  SELECT id INTO v_secret_id FROM vault.secrets WHERE name = v_token_name;
  IF v_secret_id IS NULL THEN
    PERFORM vault.create_secret(v_token, v_token_name, 'WhatsApp groups: Claude routine token');
  ELSE
    PERFORM vault.update_secret(v_secret_id, v_token);
  END IF;

  INSERT INTO public.claude_group_connections (tenant_id, fire_url_secret, fire_token_secret, saved_by)
  VALUES (p_tenant_id, v_url_name, v_token_name, auth.uid())
  ON CONFLICT (tenant_id) DO UPDATE
    SET active = true,
        saved_by = EXCLUDED.saved_by,
        updated_at = now();
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_connection_save(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_connection_save(uuid, text, text) TO authenticated;

-- Adds a group of the org to its connection, or removes it. A group that a project route lists
-- leaves that route in the same step and keeps it as its work project; only the route's owner may
-- move it.
CREATE OR REPLACE FUNCTION public.claude_group_chat_set(
  p_tenant_id uuid,
  p_group_chat_id text,
  p_connected boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_work_route uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.caller_is_tenant_admin(p_tenant_id) THEN
    RAISE EXCEPTION 'claude_group_chat_set: only an org admin can choose the groups';
  END IF;
  IF p_connected IS NULL THEN
    RAISE EXCEPTION 'claude_group_chat_set: say whether the group is connected';
  END IF;
  IF NOT p_connected THEN
    DELETE FROM public.claude_group_chats
    WHERE tenant_id = p_tenant_id AND group_chat_id = p_group_chat_id;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.claude_group_connections c WHERE c.tenant_id = p_tenant_id AND c.active
  ) THEN
    RAISE EXCEPTION 'claude_group_chat_set: connect the groups'' Claude first';
  END IF;
  IF (
    SELECT count(*) <> 1 OR bool_or(g.is_blocked)
    FROM public.whatsapp_groups g
    WHERE g.tenant_id = p_tenant_id AND g.group_chat_id = p_group_chat_id
  ) THEN
    RAISE EXCEPTION 'claude_group_chat_set: the group is blocked or not registered once in this org';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.carmen_project_routes r
    WHERE r.tenant_id = p_tenant_id
      AND p_group_chat_id = ANY (r.allowed_groups)
      AND r.owner_user_id <> auth.uid()
  ) THEN
    RAISE EXCEPTION 'claude_group_chat_set: the group is on another user''s project';
  END IF;

  -- The route that answered the group until now: the oldest one, as the webhook picks it.
  SELECT r.id INTO v_work_route
  FROM public.carmen_project_routes r
  WHERE r.tenant_id = p_tenant_id
    AND p_group_chat_id = ANY (r.allowed_groups)
    AND r.active
    AND r.purpose = 'chat'
  ORDER BY r.created_at
  LIMIT 1;
  UPDATE public.carmen_project_routes
  SET allowed_groups = array_remove(allowed_groups, p_group_chat_id)
  WHERE tenant_id = p_tenant_id AND p_group_chat_id = ANY (allowed_groups);
  INSERT INTO public.claude_group_chats (tenant_id, group_chat_id, work_route_id)
  VALUES (p_tenant_id, p_group_chat_id, v_work_route)
  ON CONFLICT (tenant_id, group_chat_id) DO UPDATE
    SET work_route_id = COALESCE(EXCLUDED.work_route_id, claude_group_chats.work_route_id);
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_chat_set(uuid, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_chat_set(uuid, text, boolean) TO authenticated;

-- ── The webhook's side ─────────────────────────────────────────────────────────────────────

-- A project owner named their project in a new group: the group joins the org's connection. True
-- when it was added; false without an active connection, or when a route or the connection has it.
CREATE OR REPLACE FUNCTION public.claude_group_chat_claim(
  p_tenant_id uuid,
  p_group_chat_id text
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  WITH added AS (
    INSERT INTO public.claude_group_chats (tenant_id, group_chat_id)
    SELECT c.tenant_id, p_group_chat_id
    FROM public.claude_group_connections c
    WHERE c.tenant_id = p_tenant_id
      AND c.active
      AND NOT EXISTS (
        SELECT 1 FROM public.carmen_project_routes r
        WHERE r.tenant_id = c.tenant_id AND p_group_chat_id = ANY (r.allowed_groups))
    ON CONFLICT DO NOTHING
    RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM added);
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_chat_claim(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_chat_claim(uuid, text) TO service_role;

-- Opens a request for a message of a connected group and starts the routine with the message and
-- the request's key. Returns the request id; raises when the group is not connected or the run
-- cannot start.
CREATE OR REPLACE FUNCTION public.claude_group_fire(
  p_reply_whatsapp jsonb,
  p_message text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_tenant uuid := (p_reply_whatsapp ->> 'tenant_id')::uuid;
  v_group text := p_reply_whatsapp ->> 'chat_id';
  v_key text := encode(extensions.gen_random_bytes(18), 'hex');
  v_message text := left(coalesce(p_message, ''), 30000);
  v_url text;
  v_token text;
  v_request uuid;
  v_net_request bigint;
  v_log uuid;
  v_has_work boolean;
BEGIN
  SELECT url.decrypted_secret, token.decrypted_secret, chat.work_route_id IS NOT NULL
  INTO v_url, v_token, v_has_work
  FROM public.claude_group_chats chat
  JOIN public.claude_group_connections c ON c.tenant_id = chat.tenant_id AND c.active
  JOIN vault.decrypted_secrets url ON url.name = c.fire_url_secret
  JOIN vault.decrypted_secrets token ON token.name = c.fire_token_secret
  WHERE chat.tenant_id = v_tenant AND chat.group_chat_id = v_group;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'claude_group_fire: the group has no active connection';
  END IF;
  IF v_url !~ '^https://api\.anthropic\.com/v1/claude_code/routines/trig_[A-Za-z0-9]+/fire$' THEN
    RAISE EXCEPTION 'claude_group_fire: the saved URL is not a routine fire URL';
  END IF;

  INSERT INTO public.claude_group_requests (tenant_id, group_chat_id, reply_whatsapp, message, reply_key_hash)
  VALUES (v_tenant, v_group, p_reply_whatsapp, v_message, encode(sha256(convert_to(v_key, 'UTF8')), 'hex'))
  RETURNING id INTO v_request;

  SELECT net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_token,
      'anthropic-version', '2023-06-01',
      'anthropic-beta', 'experimental-cc-routine-2026-04-01'
    ),
    body := jsonb_build_object('text', format(
      E'A message from a WhatsApp group:\n\n%s\n\n---\n'
      'request_id "%s", reply_key "%s". Every AIOS tool takes both; they open this group only. '
      'Answer with group_reply, up to 5 times within 2 hours. Everyone in the group reads the '
      'answer. Never show the reply_key.\n%s',
      v_message, v_request, v_key,
      CASE WHEN v_has_work
        THEN 'This group has a work project: hand it work with group_work.'
        ELSE 'This group has no work project: group_work is not available.'
      END
    )),
    timeout_milliseconds := 30000
  ) INTO v_net_request;

  INSERT INTO public.claude_fire_log (tenant_id, source, text_preview, net_request_id)
  VALUES (v_tenant, 'whatsapp_group', left(v_message, 200), v_net_request)
  RETURNING id INTO v_log;
  UPDATE public.claude_group_requests SET fire_log_id = v_log WHERE id = v_request;
  RETURN v_request;
END;
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_fire(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_fire(jsonb, text) TO service_role;

-- ── The run's side (claude-group-mcp) ──────────────────────────────────────────────────────

-- The org and group a request's key opens; no row for a wrong key, an expired request or a group
-- that was disconnected since.
CREATE OR REPLACE FUNCTION public.claude_group_request_chat(
  p_request_id uuid,
  p_reply_key text
)
RETURNS TABLE (tenant_id uuid, group_chat_id text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT r.tenant_id, r.group_chat_id
  FROM public.claude_group_requests r
  JOIN public.claude_group_chats chat
    ON chat.tenant_id = r.tenant_id AND chat.group_chat_id = r.group_chat_id
  JOIN public.claude_group_connections c ON c.tenant_id = r.tenant_id AND c.active
  WHERE r.id = p_request_id
    AND r.reply_key_hash = encode(sha256(convert_to(coalesce(p_reply_key, ''), 'UTF8')), 'hex')
    AND r.expires_at > now();
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_request_chat(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_request_chat(uuid, text) TO service_role;

-- Counts one answer and returns where it goes; no row when the key opens nothing or the request
-- had its 5 answers.
CREATE OR REPLACE FUNCTION public.claude_group_request_reply(
  p_request_id uuid,
  p_reply_key text
)
RETURNS TABLE (reply_whatsapp jsonb)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  UPDATE public.claude_group_requests r
  SET replies = r.replies + 1,
      replied_at = now()
  FROM public.claude_group_request_chat(p_request_id, p_reply_key) AS opened
  WHERE r.id = p_request_id
    AND r.tenant_id = opened.tenant_id
    AND r.replies < 5
  RETURNING r.reply_whatsapp;
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_request_reply(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_request_reply(uuid, text) TO service_role;

-- Counts one hand-off and returns the message and the project that does the group's work; no row
-- when the key opens nothing, the group has no work project or the request handed over twice.
CREATE OR REPLACE FUNCTION public.claude_group_request_work(
  p_request_id uuid,
  p_reply_key text
)
RETURNS TABLE (tenant_id uuid, group_chat_id text, reply_whatsapp jsonb, message text, work_route_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  UPDATE public.claude_group_requests r
  SET hand_offs = r.hand_offs + 1
  FROM public.claude_group_request_chat(p_request_id, p_reply_key) AS opened
  JOIN public.claude_group_chats chat
    ON chat.tenant_id = opened.tenant_id AND chat.group_chat_id = opened.group_chat_id
  JOIN public.carmen_project_routes route
    ON route.id = chat.work_route_id AND route.tenant_id = chat.tenant_id AND route.active
  WHERE r.id = p_request_id
    AND r.tenant_id = opened.tenant_id
    AND r.hand_offs < 2
  RETURNING r.tenant_id, r.group_chat_id, r.reply_whatsapp, r.message, route.id;
$fn$;

REVOKE ALL ON FUNCTION public.claude_group_request_work(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_group_request_work(uuid, text) TO service_role;

-- ── Project routes take no new group once the org has a connection ─────────────────────────

-- Refuses a group the route did not list before, in an org whose group connection is active;
-- keeping or removing a listed one passes. SECURITY DEFINER, so that the rule holds for a caller
-- who cannot read the connection.
CREATE OR REPLACE FUNCTION public.carmen_project_routes_no_new_groups()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_before text[] := '{}';
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_before := OLD.allowed_groups;
  END IF;
  IF NOT NEW.allowed_groups <@ v_before AND EXISTS (
    SELECT 1 FROM public.claude_group_connections c
    WHERE c.tenant_id = NEW.tenant_id AND c.active
  ) THEN
    RAISE EXCEPTION 'carmen_project_routes: groups connect through the group connection'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.carmen_project_routes_no_new_groups() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_carmen_project_routes_no_new_groups ON public.carmen_project_routes;
CREATE TRIGGER trg_carmen_project_routes_no_new_groups
  BEFORE INSERT OR UPDATE OF allowed_groups ON public.carmen_project_routes
  FOR EACH ROW EXECUTE FUNCTION public.carmen_project_routes_no_new_groups();
