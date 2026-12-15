-- Carmen → Claude projects (GitHub issue aios#1624): Mini Me as one WhatsApp, app and voice
-- gateway to the user's own Claude projects (PA, CTO, marketing).
--
-- carmen_project_routes: one row per project a user may reach. A message that starts with the
-- row's trigger word ("PA ...", "CTO ...") goes straight to the project's coordinator session,
-- and Carmen's contact_project tool reaches the same rows from free text. A message that lands
-- in a cloud session reads as if the user typed it there, and those sessions hold the user's
-- mail, calendar and Drive. So only a super admin writes routes, only for their own user, and
-- the server routes only that user's own messages: in the app with their own sign-in, on
-- WhatsApp only from a phone the row lists (supabase/functions/run-ai-agent/project-routes/).
--
-- carmen_project_requests: one row per message handed to a project. The project answers
-- through claude_project_reply(request id, text), so the answer reaches only the conversation
-- and the WhatsApp chat that asked. Service role only.
--
-- claude_session_messages.via gains 'project': project messages share the claude-session
-- worker's queue, but a Claude Direct follow-up never continues a project's session. The table
-- joins the supabase_realtime publication so the worker wakes on each new row.
--
-- Triggers fired: trg_carmen_project_routes_updated_at on each UPDATE of carmen_project_routes.
-- No existing row changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.carmen_project_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- The only user whose messages this row routes.
  owner_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  -- The word a message starts with to go straight to the project ("PA", "CTO").
  trigger_word text NOT NULL,
  -- Other names Carmen may read as this project in free text ("העוזר האישי").
  aliases text[] NOT NULL DEFAULT '{}',
  -- Shown before each answer: [PA].
  label text NOT NULL,
  -- What the project handles, so Carmen knows when to hand a request to it.
  description text,
  -- The project coordinator's cloud session, as the Claude CLI takes it.
  cloud_session_id text NOT NULL,
  -- The phones a WhatsApp message may come from; empty = WhatsApp never routes here.
  allowed_phones text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT carmen_project_routes_trigger_chk
    CHECK (trigger_word ~ '^[^\s]{1,32}$'),
  CONSTRAINT carmen_project_routes_label_chk
    CHECK (char_length(label) BETWEEN 1 AND 32),
  CONSTRAINT carmen_project_routes_session_chk
    CHECK (cloud_session_id ~ '^session_[A-Za-z0-9]+$')
);

COMMENT ON TABLE public.carmen_project_routes IS
  'Claude projects a user reaches through Carmen by trigger word or contact_project (aios#1624). Super admins write their own rows.';

-- One trigger word per user per org, whatever its case.
CREATE UNIQUE INDEX IF NOT EXISTS carmen_project_routes_trigger_uq
  ON public.carmen_project_routes (tenant_id, owner_user_id, lower(trigger_word));

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_carmen_project_routes_updated_at ON public.carmen_project_routes;
CREATE TRIGGER trg_carmen_project_routes_updated_at
  BEFORE UPDATE ON public.carmen_project_routes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.carmen_project_routes ENABLE ROW LEVEL SECURITY;

-- A super admin reads their own routes in an org they belong to or act in.
DROP POLICY IF EXISTS carmen_project_routes_select ON public.carmen_project_routes;
CREATE POLICY carmen_project_routes_select
  ON public.carmen_project_routes
  FOR SELECT TO authenticated
  USING (
    owner_user_id = (SELECT auth.uid())
    AND public.is_super_admin((SELECT auth.uid()))
  );

-- A super admin adds a route for their own user, in an org they belong to or act in.
DROP POLICY IF EXISTS carmen_project_routes_insert ON public.carmen_project_routes;
CREATE POLICY carmen_project_routes_insert
  ON public.carmen_project_routes
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

-- A super admin changes their own routes, which stay theirs and in an org they may write in.
DROP POLICY IF EXISTS carmen_project_routes_update ON public.carmen_project_routes;
CREATE POLICY carmen_project_routes_update
  ON public.carmen_project_routes
  FOR UPDATE TO authenticated
  USING (
    owner_user_id = (SELECT auth.uid())
    AND public.is_super_admin((SELECT auth.uid()))
  )
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND public.is_super_admin((SELECT auth.uid()))
    AND (
      public.user_is_tenant_member(tenant_id)
      OR tenant_id = public.get_user_tenant_id((SELECT auth.uid()))
    )
  );

-- A super admin removes their own routes.
DROP POLICY IF EXISTS carmen_project_routes_delete ON public.carmen_project_routes;
CREATE POLICY carmen_project_routes_delete
  ON public.carmen_project_routes
  FOR DELETE TO authenticated
  USING (
    owner_user_id = (SELECT auth.uid())
    AND public.is_super_admin((SELECT auth.uid()))
  );

-- authenticated is revoked first: the default privileges of the public schema give it every command.
REVOKE ALL ON TABLE public.carmen_project_routes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.carmen_project_routes TO authenticated;
GRANT ALL ON public.carmen_project_routes TO service_role;

CREATE TABLE IF NOT EXISTS public.carmen_project_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  route_id uuid NOT NULL REFERENCES public.carmen_project_routes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- The conversation the answer is written to.
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  -- Where the request came from; the answer goes back the same way.
  channel text NOT NULL CHECK (channel IN ('app', 'whatsapp')),
  -- The originating WhatsApp chat (wa_notify) for channel 'whatsapp'.
  reply_whatsapp jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_reply_at timestamptz,
  CONSTRAINT carmen_project_requests_whatsapp_chk
    CHECK ((channel = 'whatsapp') = (reply_whatsapp IS NOT NULL))
);

COMMENT ON TABLE public.carmen_project_requests IS
  'Messages Carmen handed to a Claude project, and where each answer goes (aios#1624). Service role only.';

CREATE INDEX IF NOT EXISTS carmen_project_requests_tenant_idx
  ON public.carmen_project_requests (tenant_id, created_at DESC);

-- No policies: only the service role (edge functions) reads or writes.
ALTER TABLE public.carmen_project_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.carmen_project_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.carmen_project_requests TO service_role;

-- Project messages use the worker's queue under their own via.
ALTER TABLE public.claude_session_messages
  DROP CONSTRAINT IF EXISTS claude_session_messages_via_check;
ALTER TABLE public.claude_session_messages
  ADD CONSTRAINT claude_session_messages_via_check
  CHECK (via IN ('routine', 'worker', 'project'));

-- Realtime: the claude-session worker wakes on each queued message instead of on its next poll.
-- RLS still applies to subscribers: the table has no policies, so only the service role hears it.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE NOTICE 'claude_session_messages: publication supabase_realtime does not exist; the table was not added to it';
  ELSIF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'claude_session_messages'
  ) THEN
    RAISE NOTICE 'claude_session_messages: already in publication supabase_realtime';
  ELSE
    ALTER PUBLICATION supabase_realtime ADD TABLE public.claude_session_messages;
  END IF;
END
$$;

-- Sends a project's answer to the conversation and the chat that asked, through carmen-project-reply.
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

  return jsonb_build_object('queued', true, 'tenant_id', v_tenant, 'http_request_id', v_req);
end;
$function$;

REVOKE ALL ON FUNCTION public.claude_project_reply(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claude_project_reply(uuid, text) TO service_role;
