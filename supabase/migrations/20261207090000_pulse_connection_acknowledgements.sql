-- Pulse dashboard: "mark as fine" for a client the pulse cannot read.
--
-- Instant pulse WhatsApp now carries only critical findings; a stale sync and a missing,
-- switched-off or Analytics/SEO-only campaign table show on the dashboard's "not connected"
-- list instead (src/components/pulse/unconnected/). A member who knows a client is fine that
-- way (an SEO-only client, a paused account) marks it, and it leaves the list until its kind
-- changes: one row per org, client and kind.
--
-- Triggers fired: none. No existing row changes. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.pulse_connection_acknowledgements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The org whose dashboard hides the client (the viewer's org).
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  -- Why the pulse cannot read it, as the dashboard names it (UnconnectedKind).
  kind text NOT NULL,
  acknowledged_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  acknowledged_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pulse_connection_acknowledgements_kind_chk
    CHECK (kind IN ('table_off', 'analytics_only', 'no_table', 'stale_sync')),
  CONSTRAINT pulse_connection_acknowledgements_uq UNIQUE (tenant_id, client_id, kind)
);

COMMENT ON TABLE public.pulse_connection_acknowledgements IS
  'Clients marked fine on the pulse dashboard''s not-connected list, per org and kind.';

ALTER TABLE public.pulse_connection_acknowledgements ENABLE ROW LEVEL SECURITY;

-- A member of the org reads its marks for clients they can access.
DROP POLICY IF EXISTS pulse_connection_acknowledgements_select
  ON public.pulse_connection_acknowledgements;
CREATE POLICY pulse_connection_acknowledgements_select
  ON public.pulse_connection_acknowledgements
  FOR SELECT TO authenticated
  USING (
    public.user_is_tenant_member(tenant_id)
    AND public.user_can_access_client((SELECT auth.uid()), client_id)
  );

-- A member of the org marks a client they can access, as themselves.
DROP POLICY IF EXISTS pulse_connection_acknowledgements_insert
  ON public.pulse_connection_acknowledgements;
CREATE POLICY pulse_connection_acknowledgements_insert
  ON public.pulse_connection_acknowledgements
  FOR INSERT TO authenticated
  WITH CHECK (
    public.user_is_tenant_member(tenant_id)
    AND public.user_can_access_client((SELECT auth.uid()), client_id)
    AND acknowledged_by = (SELECT auth.uid())
  );

-- A member of the org removes a mark for a client they can access.
DROP POLICY IF EXISTS pulse_connection_acknowledgements_delete
  ON public.pulse_connection_acknowledgements;
CREATE POLICY pulse_connection_acknowledgements_delete
  ON public.pulse_connection_acknowledgements
  FOR DELETE TO authenticated
  USING (
    public.user_is_tenant_member(tenant_id)
    AND public.user_can_access_client((SELECT auth.uid()), client_id)
  );

GRANT SELECT, INSERT, DELETE ON public.pulse_connection_acknowledgements TO authenticated;
