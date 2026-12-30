/* eslint-disable @typescript-eslint/no-explicit-any */
import { loadCarmenReportRecipients } from "../../_shared/carmen-report-recipients/load.ts";
import { isWatchedAccountIssue } from "../../_shared/pulse/account-watch-overlap.ts";
import { loadOpenIntegrationDisconnects } from "../../_shared/pulse/connection-disconnects.ts";
import { queuePulseWhatsApp } from "../delivery/queue-whatsapp.ts";
import type { OffReportSpend } from "../../_shared/pulse/report-off-spending.ts";
import { gatedInstantAlerts, noInstantAlerts } from "../instant-alerts-gate.ts";
import { loadAccountWatchers } from "../tenant/account-watchers.ts";

/** The org's slug, report recipients and WhatsApp queue for its messages. */
export async function loadOrgReport(supabase: any, tenantId: string) {
  const { data: tenantRow } = await supabase
    .from("tenants")
    .select("slug, name")
    .eq("id", tenantId)
    .maybeSingle();
  const tenantSlug = tenantRow?.slug || tenantId;
  const report = await loadCarmenReportRecipients(supabase, tenantId);
  if (report.error) {
    console.error(
      "[campaign-pulse] report recipients unavailable",
      tenantId,
      report.error,
    );
  }
  /** Queues one pulse message to `phone` for this org. */
  function queueToPhone(message: string, phone: string) {
    return queuePulseWhatsApp(supabase, tenantId, tenantSlug, message, phone);
  }

  return { tenantRow, tenantSlug, report, queueToPhone };
}

/**
 * The run's instant alerts. The org's own lost connections join its
 * connection_lost alerts (AIO-342), so they run even with no client; a
 * failure is logged and sends nothing.
 */
export async function runInstantAlerts(input: {
  supabase: any;
  tenantId: string;
  setting: any;
  body: any;
  org: Awaited<ReturnType<typeof loadOrgReport>>;
  campaignClients: Array<any>;
  snapshots: Array<any>;
  offReportSpendByClient: Map<string, Array<OffReportSpend>>;
  criticalIssues: Array<any>;
}) {
  const { supabase, tenantId, org, snapshots } = input;
  const { tenantSlug } = org;
  const openDisconnects = await loadOpenIntegrationDisconnects(
    supabase,
    tenantId,
  );
  let instantAlerts = noInstantAlerts();
  if (snapshots.length || openDisconnects.disconnects.length) {
    try {
      const stoppedAccountClients = new Set(
        input.criticalIssues
          .filter(isWatchedAccountIssue)
          .map((issue) => issue.clientId),
      );
      const watchers = await loadAccountWatchers(
        supabase,
        input.campaignClients.filter((client) =>
          stoppedAccountClients.has(client.id),
        ),
      );
      instantAlerts = await gatedInstantAlerts(input.setting, input.body, {
        supabase,
        tenantId,
        tenantSlug,
        orgName: org.tenantRow?.name || tenantSlug,
        reportRecipients: org.report.recipients,
        snapshots: snapshots.map((snapshot) => ({
          ...snapshot,
          off_report_spend: input.offReportSpendByClient.get(
            snapshot.client_id,
          ),
          account_watcher_ids: watchers.get(snapshot.client_id),
        })),
        criticalIssues: input.criticalIssues,
        disconnects: openDisconnects.disconnects,
        rules: input.setting.pulse_alert_rules,
        queueWhatsApp: (message, chatId) =>
          queuePulseWhatsApp(supabase, tenantId, tenantSlug, message, chatId),
      });
    } catch (instantAlertError) {
      console.warn(
        "[campaign-pulse] instant alerts failed",
        tenantId,
        instantAlertError,
      );
    }
  }
  return { instantAlerts, openDisconnects };
}
