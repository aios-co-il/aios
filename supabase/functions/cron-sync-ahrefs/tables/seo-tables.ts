import { needsSeoSyncThisMonth } from "../../_shared/seo-sync.ts";
import {
  type CronDb,
  type LatestReport,
  type SeoTable,
  tableSettings,
} from "../context.ts";

const SEO_REPORT_SOURCES = new Set(["ahrefs_reports", "seo_unified"]);

/** The ahrefs tables whose data source is an SEO report, ordered by id. */
export async function loadSeoTables(
  supabase: CronDb,
): Promise<Array<SeoTable>> {
  const { data: allTables, error: tablesError } = await supabase
    .from("crm_tables")
    .select(
      "id, tenant_id, name, client_id, integration_settings, integration_type",
    )
    .eq("integration_type", "ahrefs")
    .order("id");

  if (tablesError) {
    throw tablesError;
  }

  return ((allTables || []) as Array<SeoTable>).filter((t) =>
    isSeoReportTable(tableSettings(t)),
  );
}

/** The client a table reports on: its settings' clientId, else its column. */
export function clientIdFromTable(t: SeoTable): string | null {
  const settings = tableSettings(t);
  return (
    (settings.clientId as string) ||
    (settings.client_id as string) ||
    t.client_id ||
    null
  );
}

/** The tables to sync: all with `force`, else those not synced this month. */
export function pendingTables(
  seoTables: Array<SeoTable>,
  latestReportByClient: Map<string, LatestReport>,
  forceAll: boolean,
): Array<SeoTable> {
  if (forceAll) {
    return seoTables;
  }
  return seoTables.filter((t) => {
    const settings = tableSettings(t);
    const clientId = clientIdFromTable(t);
    const latest = clientId ? latestReportByClient.get(clientId) : undefined;
    return needsSeoSyncThisMonth(
      settings.last_sync_at as string | undefined,
      latest?.received_at,
    );
  });
}

/** True when the table's data source is an Ahrefs or unified SEO report. */
function isSeoReportTable(
  settings: Record<string, unknown> | null | undefined,
): boolean {
  const ds = settings?.data_source;
  return typeof ds === "string" && SEO_REPORT_SOURCES.has(ds);
}
