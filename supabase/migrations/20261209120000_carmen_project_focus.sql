-- Who a chat with Carmen's line is talking to (aios#1624 follow-up): once a message reaches a
-- Claude project ("לילו …"), the chat's next messages keep going to that project without its
-- name, until the user names Carmen ("כרמן …", "מיני מי …") or another project, or the chat is
-- quiet for 30 minutes (supabase/functions/_shared/project-routes/focus.ts). Carmen does not
-- answer a message meant for the project, and the project gets none meant for Carmen.
--
-- carmen_project_focus: one row per chat that is with a project; no row means Carmen.
-- chat_key is "whatsapp:<phone digits>" for a private chat on the line, or
-- "conversation:<ai_conversations id>" for an app chat or app voice call.
-- Service role only: the edge functions read and write it, no user does.
--
-- Triggers fired: none. No existing row changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.carmen_project_focus (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  chat_key text NOT NULL,
  -- The project the chat is with; a removed route ends the focus.
  route_id uuid NOT NULL REFERENCES public.carmen_project_routes(id) ON DELETE CASCADE,
  -- The user's last message to the project, or the project's last answer: the 30 minutes run from it.
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, chat_key),
  CONSTRAINT carmen_project_focus_chat_key_chk
    CHECK (chat_key ~ '^(whatsapp|conversation):[A-Za-z0-9-]{1,64}$')
);

COMMENT ON TABLE public.carmen_project_focus IS
  'The Claude project a Carmen chat is talking to, so follow-ups without its name reach it (aios#1624). Service role only.';

CREATE INDEX IF NOT EXISTS carmen_project_focus_route_idx
  ON public.carmen_project_focus (route_id);

-- No policies: service role only.
ALTER TABLE public.carmen_project_focus ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.carmen_project_focus FROM PUBLIC, anon, authenticated;
