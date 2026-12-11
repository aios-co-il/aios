/**
 * Fire-and-forget lead_created automation trigger: not awaited, so it never
 * blocks the response; aborted after 5s.
 */
export function triggerLeadCreated(
  env: { supabaseUrl: string; supabaseKey: string },
  // deno-lint-ignore no-explicit-any
  lead: any,
  routingPayload: Record<string, unknown>,
  tenantId: string,
): void {
  const { supabaseUrl, supabaseKey } = env;
  const automationAbort = new AbortController();
  setTimeout(() => automationAbort.abort(), 5000); // 5s max
  fetch(`${supabaseUrl}/functions/v1/trigger-automation`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${supabaseKey}`,
    },
    body: JSON.stringify({
      trigger_type: "lead_created",
      data: {
        id: lead.id,
        lead_id: lead.id,
        company_name: lead.company_name,
        contact_name: lead.contact_name,
        phone: lead.phone,
        email: lead.email,
        notes: lead.notes,
        status: lead.status,
        source: lead.source,
        campaign_name: lead.campaign_name,
        agency_id: lead.agency_id,
        ...routingPayload,
      },
      tenant_id: tenantId,
    }),
    signal: automationAbort.signal,
  })
    .then((r) => {
      if (!r.ok) {
        r.text().then((t) => console.error("⚠️ Automation trigger failed:", t));
      }
    })
    .catch((e) => console.error("⚠️ Automation trigger error:", e.message));
}
