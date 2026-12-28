-- Signed-in users read the stage and status history of the leads they see.
-- Writing stays with the leads trigger (20261224160000_lead_status_events).

-- Readable exactly when the lead is, and only under the lead's own tenant. The
-- EXISTS applies the leads RLS (tenant, role and agency-share rules).
CREATE POLICY "Users can view status events of visible leads"
  ON public.lead_status_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_status_events.lead_id
        AND l.tenant_id = lead_status_events.tenant_id
    )
  );

GRANT SELECT ON public.lead_status_events TO authenticated;
