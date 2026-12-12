/* eslint-disable @typescript-eslint/no-explicit-any */
import { tableMatchesServices } from "../../_shared/campaign-pulse.ts";
import { resolveNoRecentClientCall } from "../../_shared/pulse/client-call.ts";
import { clientCampaignServices } from "../context.ts";
import { loadOffReportSpend } from "../report-tables.ts";
import type { ClientPulseContext } from "./client-context.ts";
import { scoreClientRecords } from "./client-records.ts";
import { clientFlagsOf, clientStatusOf } from "./client-status.ts";
import { classifyClientGoals } from "./goal-classification.ts";
import { lastMetaChangeOf } from "./meta-change.ts";
import { snapshotRow } from "./snapshot-row.ts";

/**
 * One client's snapshot row: its campaign records scored per goal, the
 * campaign breakdown, contact and Meta change fields. Records the client's
 * switched-off report spend in the context on the way.
 */
export async function buildClientSnapshot(
  ctx: ClientPulseContext,
  client: any,
) {
  const { supabase, now, windows, reportTables } = ctx;
  const activeTables = ctx.activeTablesByClient.get(client.id) || [];
  const lastMetaChange = await lastMetaChangeOf(
    activeTables,
    ctx.metaToken,
    ctx.metaBudget,
  );
  const scored = await scoreClientRecords(ctx, client, activeTables);
  const { records, goalMode, campaignBreakdown } = scored;
  const configuredForClient = reportTables.allTables.filter(
    (table: any) =>
      table.client_id === client.id &&
      tableMatchesServices(table, clientCampaignServices(client)),
  );
  const latestCall = ctx.latestCallByClient.get(client.id) || null;
  const lastClientCallAt = ctx.clientCallDataAvailable
    ? latestCall?.last_client_call_at || null
    : undefined;
  // Contact indicator only (AIO-227): never part of the campaign status.
  const noRecentClientCall = resolveNoRecentClientCall(
    lastClientCallAt,
    now.getTime(),
  );
  const stoppedCount = ctx.stoppedByClient.get(client.id) || 0;
  const classifications = classifyClientGoals({
    client,
    records,
    goalOf: scored.goalOf,
    recordsByGoal: {
      leads: scored.leadRecords,
      ecommerce: scored.ecommerceRecords,
    },
    metricsByGoal: {
      leads: scored.leadMetrics,
      ecommerce: scored.ecommerceMetrics,
    },
    activeTables,
    configuredForClient,
    goalMode,
    stoppedCount,
    now,
    windows,
  });
  const statusInput = {
    goalMode,
    ...classifications,
    campaignBreakdown,
    leadRecordCount: scored.leadRecords.length,
    stoppedCount,
  };
  const statuses = clientStatusOf(statusInput);
  // A failed read must not turn the client's row into no_data: it is
  // logged and the run raises no report_off_spending for this client.
  const offReportSpend = await loadOffReportSpend(
    supabase,
    reportTables.offByClient.get(client.id) || [],
    { start: windows.current3Start, end: windows.end },
    records,
  ).catch((offSpendError) => {
    console.error(
      "[campaign-pulse] switched-off report spend unavailable",
      client.id,
      offSpendError,
    );
    return [];
  });
  ctx.offReportSpendByClient.set(client.id, offReportSpend);
  const { flags, stalePlatforms } = clientFlagsOf(statusInput);
  const isEcommerce = goalMode === "ecommerce" || goalMode === "hybrid";
  console.log("[campaign-pulse] client classified", {
    client_id: client.id,
    client_name: client.name,
    status: statuses.status,
    tables: activeTables.map((table: any) => ({
      id: table.id,
      type: table.integration_type,
      campaign_active: table.campaign_active,
    })),
    recent_records: scored.recent.length,
    is_ecommerce: isEcommerce,
    stale_platforms: stalePlatforms,
    flags,
    no_recent_client_call: noRecentClientCall,
  });
  return snapshotRow({
    tenantId: ctx.tenantId,
    client,
    now,
    scored,
    statuses,
    flags,
    isEcommerce,
    lastMetaChange,
    latestCall,
    noRecentClientCall,
  });
}
