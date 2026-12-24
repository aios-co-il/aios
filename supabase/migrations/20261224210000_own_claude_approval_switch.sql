-- A second approval switch per org: whether the WhatsApp messages a member's own
-- Claude starts (claude-byo-mcp) wait in agent_approval_queue.
--
-- On by default, as today, for every org and for an org with no row. With it off,
-- a send from the org's lines or to its staff runs at once, logged and limited per
-- hour (supabase/functions/run-ai-agent/direct-tools/own-claude-send.ts). Every
-- other tool that waits for approval still waits.
--
-- The table's policies and grants are unchanged: members read the row, owners
-- write it. Triggers fired: none (no row is updated). Safe to re-run.

ALTER TABLE public.tenant_agent_approval_settings
  ADD COLUMN IF NOT EXISTS own_claude_requires_approval boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.tenant_agent_approval_settings.own_claude_requires_approval IS
  'Whether WhatsApp messages started by a member''s own Claude wait for approval. No row = on.';
