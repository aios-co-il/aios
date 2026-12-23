-- AIOS × Claude: a private chat stays with the org's own Claude for its next messages
-- (_shared/claude-byo/follow-up.ts). The time the person returned the chat to Carmen; the
-- table's policies and grants are unchanged.
ALTER TABLE public.tenant_claude_requests
  ADD COLUMN IF NOT EXISTS follow_up_ended_at timestamptz;

-- The last request of a chat, read on each private message from a phone a route allows.
CREATE INDEX IF NOT EXISTS tenant_claude_requests_chat_idx
  ON public.tenant_claude_requests (tenant_id, integration_id, chat_phone, created_at DESC);
