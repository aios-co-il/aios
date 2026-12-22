-- The org's "send only with approval" switch for its agent (Carmen, whatever her name).
--
-- On: a WhatsApp message to a lead, a client or a free number, and a lead status
-- change, wait in agent_approval_queue instead of running at once
-- (supabase/functions/run-ai-agent/org-approval/).
--
-- No row means on, so an org created after this migration starts with approval.
-- Every org that exists now gets a row with the switch off, so nothing changes
-- for it until one of its owners turns the switch on.
--
-- Members read their org's switch; owners, agency owners and a super admin acting
-- in the org write it (carmen_manager_is_owner). No delete: an org turns it off by
-- saving false.
--
-- Triggers fired: the updated_at trigger below, on UPDATE of the new table only.
-- No existing table, policy or grant changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.tenant_agent_approval_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  outbound_requires_approval boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.tenant_agent_approval_settings IS
  'Per-org switch: the agent''s WhatsApp sends and lead status changes wait for approval. No row = on.';

-- The orgs that exist today keep running without approval.
INSERT INTO public.tenant_agent_approval_settings (tenant_id, outbound_requires_approval)
SELECT id, false FROM public.tenants
ON CONFLICT (tenant_id) DO NOTHING;

-- Keeps updated_at current on every change.
DROP TRIGGER IF EXISTS trg_tenant_agent_approval_settings_updated_at
  ON public.tenant_agent_approval_settings;
CREATE TRIGGER trg_tenant_agent_approval_settings_updated_at
  BEFORE UPDATE ON public.tenant_agent_approval_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_agent_approval_settings ENABLE ROW LEVEL SECURITY;

-- Members of the org, and super admins, read its switch.
DROP POLICY IF EXISTS tenant_agent_approval_settings_select
  ON public.tenant_agent_approval_settings;
CREATE POLICY tenant_agent_approval_settings_select
  ON public.tenant_agent_approval_settings
  FOR SELECT TO authenticated
  USING (
    public.user_is_tenant_member(tenant_id)
    OR public.is_super_admin((SELECT auth.uid()))
  );

-- Owners of the org (or a super admin acting in it) save the switch the first time.
DROP POLICY IF EXISTS tenant_agent_approval_settings_insert
  ON public.tenant_agent_approval_settings;
CREATE POLICY tenant_agent_approval_settings_insert
  ON public.tenant_agent_approval_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.carmen_manager_is_owner(tenant_id));

-- Owners of the org (or a super admin acting in it) change the switch.
DROP POLICY IF EXISTS tenant_agent_approval_settings_update
  ON public.tenant_agent_approval_settings;
CREATE POLICY tenant_agent_approval_settings_update
  ON public.tenant_agent_approval_settings
  FOR UPDATE TO authenticated
  USING (public.carmen_manager_is_owner(tenant_id))
  WITH CHECK (public.carmen_manager_is_owner(tenant_id));

-- authenticated is revoked first: the default privileges of the public schema give it every command.
REVOKE ALL ON TABLE public.tenant_agent_approval_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.tenant_agent_approval_settings TO authenticated;
GRANT ALL ON public.tenant_agent_approval_settings TO service_role;
