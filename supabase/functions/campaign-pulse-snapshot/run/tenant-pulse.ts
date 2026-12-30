/* eslint-disable @typescript-eslint/no-explicit-any */
import { buildPulseDashboardAbsoluteUrl } from "../../_shared/campaign-pulse.ts";
import type { OffReportSpend } from "../../_shared/pulse/report-off-spending.ts";
import type { ClientPulseContext } from "../client/client-context.ts";
import { pulseClientWindows } from "../client-windows.ts";
import { getMetaToken } from "../meta-token.ts";
import { keptDigest } from "../remember-pulse.ts";
import { deliverPulse } from "./delivery.ts";
import type { RunFlags } from "./flags.ts";
import { loadOrgReport, runInstantAlerts } from "./org-report.ts";
import { recordTenantRun } from "./record.ts";
import { buildSnapshots, storeSnapshots } from "./snapshots.ts";
import { loadTenantInputs } from "./tenant-inputs.ts";

/**
 * One org's pulse: snapshot every campaign client, store the rows, send the
 * instant alerts and (when asked and claimed) the digest, then log the run.
 * Returns the org's entry in the response, with `error` when a step failed.
 */
export async function runTenantPulse(
  supabase: any,
  setting: any,
  body: any,
  flags: RunFlags,
) {
  const started = Date.now();
  const tenantId = setting.tenant_id;
  const inputs = await loadTenantInputs(supabase, tenantId);
  if ("error" in inputs) {
    return { tenant_id: tenantId, error: inputs.error };
  }
  const clientContext = await clientContextOf(supabase, setting, inputs);
  const snapshots = await buildSnapshots(clientContext, inputs.campaignClients);
  const storeError = await storeSnapshots(supabase, tenantId, snapshots);
  if (storeError) {
    return { tenant_id: tenantId, error: storeError };
  }

  const org = await loadOrgReport(supabase, tenantId);
  const { instantAlerts, openDisconnects } = await runInstantAlerts({
    supabase,
    tenantId,
    setting,
    body,
    org,
    campaignClients: inputs.campaignClients,
    snapshots,
    offReportSpendByClient: clientContext.offReportSpendByClient,
    criticalIssues: inputs.criticalIssues,
  });
  const dashboardUrl = buildPulseDashboardAbsoluteUrl(org.tenantSlug);
  const fullOrg = !flags.previewOnlyDelivery && !flags.campaignerNameFilter;
  const pulse = {
    snapshots,
    dashboardUrl,
    criticalIssues: inputs.criticalIssues,
    fullOrg,
  };
  const digest = await keptDigest(supabase, tenantId, org.report, pulse);
  const delivery = await deliverPulse({
    supabase,
    tenantId,
    setting,
    flags,
    org,
    instantAlertsSent: instantAlerts.sent,
    snapshots,
    digest,
    dashboardUrl,
  });
  return await recordTenantRun({
    supabase,
    tenantId,
    setting,
    flags,
    started,
    snapshots,
    onboardingClients: inputs.onboardingClients,
    metaCalls: clientContext.metaBudget.calls,
    dashboardUrl,
    report: org.report,
    instantAlerts,
    openDisconnects,
    digest,
    delivery,
  });
}

/**
 * What scoring the org's clients shares. The windows are Israel full days
 * ending yesterday, like campaign_breakdown: the 7-day window and its prior
 * week never include today's partial day.
 */
async function clientContextOf(
  supabase: any,
  setting: any,
  inputs: Exclude<
    Awaited<ReturnType<typeof loadTenantInputs>>,
    { error: unknown }
  >,
): Promise<ClientPulseContext> {
  const metaToken = await getMetaToken(supabase, setting.tenant_id);
  const now = new Date();
  return {
    supabase,
    tenantId: setting.tenant_id,
    setting,
    now,
    windows: pulseClientWindows(now),
    metaToken,
    metaBudget: { calls: 0 },
    reportTables: inputs.reportTables,
    activeTablesByClient: inputs.activeTablesByClient,
    latestCallByClient: inputs.latestCallByClient,
    clientCallDataAvailable: inputs.clientCallDataAvailable,
    stoppedByClient: inputs.stoppedByClient,
    offReportSpendByClient: new Map<string, Array<OffReportSpend>>(),
  };
}
