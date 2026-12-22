-- The sales agent (automation scope tenant_leads) writes to a new lead once. This column is the
-- claim: the first event that sets it sends, every later one finds it taken.
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS agent_first_message_at timestamptz;

COMMENT ON COLUMN public.leads.agent_first_message_at IS
  'When the org''s sales agent wrote its first message to this lead (or queued it for approval). Set once, by trigger-automation.';

-- The hourly cap counts an org's recent first messages.
CREATE INDEX IF NOT EXISTS idx_leads_agent_first_message
  ON public.leads (tenant_id, agent_first_message_at)
  WHERE agent_first_message_at IS NOT NULL;
