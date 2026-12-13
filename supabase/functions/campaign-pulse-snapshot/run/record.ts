/* eslint-disable @typescript-eslint/no-explicit-any */
import type { PulseDelivery } from "./delivery.ts";
import type { RunFlags } from "./flags.ts";

/**
 * Logs the org's run in heartbeat_logs and returns its entry in the
 * response.
 */
export async function recordTenantRun(run: {
  supabase: any;
  tenantId: string;
  setting: any;
  flags: RunFlags;
  started: number;
  snapshots: Array<any>;
  onboardingClients: Array<any>;
  metaCalls: number;
  dashboardUrl: string;
  report: any;
  instantAlerts: any;
  openDisconnects: { disconnects: Array<unknown>; error: string | null };
  digest: string;
  delivery: PulseDelivery;
}) {
  const { tenantId, snapshots, report, delivery, flags } = run;
  await run.supabase.from("heartbeat_logs").insert({
    tenant_id: tenantId,
    tasks_reviewed: snapshots.length,
    actions_taken: [
      {
        type: "deterministic_campaign_pulse",
        sent: delivery.sent,
        ai_used: false,
        external_api_calls: run.metaCalls,
        dashboard_url: run.dashboardUrl,
        clients_checked: snapshots.length,
        report_recipients_skipped: report.skipped,
        report_recipients_list_unreachable: report.listUnreachable,
        report_recipients_error: report.error,
        scoped_deliveries: delivery.scopedDeliveries,
        instant_alerts: run.instantAlerts,
        open_disconnects: run.openDisconnects.disconnects.length,
        open_disconnects_error: run.openDisconnects.error,
      },
    ],
    summary: run.digest,
    duration_ms: Date.now() - run.started,
  });
  return {
    tenant_id: tenantId,
    clients: snapshots.length,
    instant_alerts: run.instantAlerts,
    onboarding_clients: run.onboardingClients.length,
    onboarding_open_tasks: run.onboardingClients.reduce(
      (total: number, client: any) => total + client.open_tasks.length,
      0,
    ),
    sent: delivery.sent,
    scoped_deliveries: delivery.scopedDeliveries,
    delivery_channel: "carmen_direct",
    delivery_requested: flags.deliveryRequested,
    skipped_duplicate_delivery:
      flags.deliveryRequested &&
      run.setting.campaign_pulse_enabled &&
      !flags.manualDeliveryBypass &&
      !delivery.deliveryClaimed,
    ai_used: false,
    external_api_calls: run.metaCalls,
  };
}
