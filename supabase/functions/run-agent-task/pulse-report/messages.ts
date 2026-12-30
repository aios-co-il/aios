import {
  buildPulseDashboardAbsoluteUrl,
  buildPulseWhatsAppDigest,
  filterPulseRowsByClientIds,
} from "../../_shared/campaign-pulse.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { loadPulseCacheRows } from "../../run-ai-agent/executors/pulse-cache-rows.ts";
import { loadPulseCriticalIssues } from "../../run-ai-agent/executors/pulse-critical-issues.ts";
import { buildPulseDetailReport } from "../../run-ai-agent/pulse-detail/report.ts";
import type { PulseReportRecipient } from "./recipients.ts";

/** A pulse older than this is a stopped sync, not a report. */
const MAX_PULSE_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the function that writes a recipient's report from the tenant's
 * saved pulse, the same text get_latest_campaign_pulse gives on WhatsApp. It
 * returns null when none of their clients has a pulse from the last day.
 */
export async function loadPulseReportWriter(
  supabase: DbClient,
  tenantId: string,
): Promise<(recipient: PulseReportRecipient) => string | null> {
  const [saved, { data: tenant, error }] = await Promise.all([
    loadPulseCacheRows(
      {},
      {
        supabase,
        accessibleTenantIds: [tenantId],
        callerCampaignerId: null,
        callerManagedAgencyIds: null,
        bypassCampaignerScope: true,
      },
    ),
    supabase.from("tenants").select("slug").eq("id", tenantId).maybeSingle(),
  ]);
  if (error) {
    throw error;
  }
  const oldest = Date.now() - MAX_PULSE_AGE_MS;
  const rows = saved.filter(
    (row) => new Date(row.calculated_at).getTime() >= oldest,
  );
  const issues = await loadPulseCriticalIssues(supabase, [tenantId], rows);
  const dashboardUrl = buildPulseDashboardAbsoluteUrl(tenant?.slug || tenantId);

  return ({ name, clientIds }) => {
    if (!clientIds) {
      return rows.length
        ? buildPulseWhatsAppDigest(rows, dashboardUrl, issues)
        : null;
    }
    const own = filterPulseRowsByClientIds(rows, clientIds);
    return own.length
      ? buildPulseDetailReport(own, {
          title: name,
          dashboardUrl,
          criticalIssues: issues.filter((issue) =>
            clientIds.includes(issue.clientId),
          ),
        })
      : null;
  };
}
