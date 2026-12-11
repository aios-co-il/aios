import { pickSeoSyncDomain } from "../_shared/seo-sync.ts";
import {
  type CronState,
  jsonResponse,
  type SeoTable,
  tableSettings,
} from "./context.ts";
import { clientIdFromTable } from "./tables/seo-tables.ts";

/** The numbers a dry run reports next to its batch. */
export type DryRunTotals = {
  totalSeoTables: number;
  pendingThisMonth: number;
  batchOffset: number;
  hasMore: boolean;
};

/** What the batch would sync and from which domain, with nothing called. */
export function dryRunResponse(
  state: CronState,
  tables: Array<SeoTable>,
  totals: DryRunTotals,
  startedAt: string,
): Response {
  return jsonResponse({
    startedAt,
    dry_run: true,
    total_seo_tables: totals.totalSeoTables,
    pending_this_month: totals.pendingThisMonth,
    batch_offset: totals.batchOffset,
    batch: tables.map((t) => batchDetail(state, t)),
    hasMore: totals.hasMore,
    note: "UI 'סונכרן' = ahrefs_reports.received_at; CategorySyncControl/cron used only integration_settings.last_sync_at until aligned.",
  });
}

/** One table of the dry run: its client, candidate domains and the pick. */
function batchDetail(state: CronState, t: SeoTable) {
  const settings = tableSettings(t);
  const clientId = clientIdFromTable(t);
  const client = clientId ? state.clientRows.get(clientId) : null;
  const latest = clientId
    ? state.latestReportByClient.get(clientId)
    : undefined;
  const resolved = pickSeoSyncDomain({
    settings,
    client,
    tableName: t.name,
    latestReportDomain: latest?.domain,
  });
  return {
    tableId: t.id,
    name: t.name,
    tenant_id: t.tenant_id,
    client_id: clientId,
    client_name: client?.name ?? null,
    website: client?.website ?? null,
    ahrefs_domain: client?.ahrefs_domain ?? null,
    targetDomain: settings.targetDomain ?? null,
    linkedGscSiteUrl: settings.linkedGscSiteUrl ?? null,
    latest_report_domain: latest?.domain ?? null,
    latest_report_received_at: latest?.received_at ?? null,
    table_last_sync_at: settings.last_sync_at ?? null,
    resolved_domain: resolved.domain || null,
    resolved_from: resolved.from,
    client_missing: clientId && !client,
  };
}
