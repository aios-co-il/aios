import { pickSeoSyncDomain } from "../../_shared/seo-sync.ts";
import { type CronState, type SeoTable, tableSettings } from "../context.ts";
import { clientIdFromTable } from "../tables/seo-tables.ts";
import { fetchSnapshot } from "./fetch-snapshot.ts";

/** One table's outcome in the run's results. */
export type TableResult = Record<string, unknown> & {
  status: "success" | "failed" | "skipped";
};

/**
 * Syncs one SEO table: skips it without a client or domain, else fetches
 * the client's snapshot and stamps the table's last_sync_at.
 */
export async function syncTable(
  state: CronState,
  t: SeoTable,
): Promise<TableResult> {
  const settings = tableSettings(t);
  const clientId = clientIdFromTable(t);
  if (!clientId) {
    return { tableId: t.id, status: "skipped", reason: "missing clientId" };
  }

  const client = state.clientRows.get(clientId);
  if (!client) {
    return {
      tableId: t.id,
      name: t.name,
      status: "skipped",
      reason: "client not found — orphaned SEO table; re-link or delete",
    };
  }

  const latest = state.latestReportByClient.get(clientId);
  const resolved = pickSeoSyncDomain({
    settings,
    client,
    tableName: t.name,
    latestReportDomain: latest?.domain,
  });
  const domain = resolved.domain;
  if (!domain) {
    return {
      tableId: t.id,
      name: t.name,
      status: "skipped",
      reason:
        "no domain — set דומיין Ahrefs / אתר בחיבורים, GSC link, or sync Ahrefs once",
      client_name: client.name,
    };
  }

  try {
    const answer = await fetchSnapshot(state, clientId, domain, settings);
    if (!answer.ok || answer.json?.error) {
      return {
        tableId: t.id,
        name: t.name,
        status: "failed",
        error: answer.json?.error || answer.statusText,
        details: answer.json?.details ?? null,
        resolved_domain: domain,
        resolved_from: resolved.from,
      };
    }

    const syncedAt = await stampSynced(state, t, settings, domain);
    return {
      tableId: t.id,
      name: t.name,
      status: "success",
      domain: answer.json?.domain ?? domain,
      resolved_from: resolved.from,
      keywords_count: answer.json?.keywords_count ?? null,
      tracked_count: answer.json?.tracked_count ?? null,
      last_sync_at: syncedAt,
      previous_report_received_at: latest?.received_at ?? null,
    };
  } catch (e: unknown) {
    return {
      tableId: t.id,
      name: t.name,
      status: "failed",
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

/** Records the sync time and the domain used on the table; returns the time. */
async function stampSynced(
  state: CronState,
  t: SeoTable,
  settings: Record<string, unknown>,
  domain: string,
): Promise<string> {
  const syncedAt = new Date().toISOString();
  await state.supabase
    .from("crm_tables")
    .update({
      integration_settings: {
        ...settings,
        last_sync_at: syncedAt,
        targetDomain: domain,
      },
    })
    .eq("id", t.id);
  return syncedAt;
}
