import type { Json } from "../../_shared/database.types.ts";
import { getString } from "../../_shared/provider-json.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { AhrefsConfig } from "../config.ts";
import { json } from "../responses.ts";
import { reportRecords, reportsForTarget } from "./report-records.ts";

/** The synced table as the sync needs it. */
export type TableRow = {
  tenant_id: string;
  client_id: string | null;
  integration_settings: unknown;
};

/**
 * Refreshes a reports-backed table from the client's stored ahrefs_reports
 * (newest first): replaces its records and stamps the sync time.
 */
export async function syncFromReports(
  supabase: DbClient,
  tableId: string,
  tableRow: TableRow,
  settings: Json,
  config: AhrefsConfig,
): Promise<Response> {
  const clientId =
    getString(settings, "clientId") ||
    getString(settings, "client_id") ||
    tableRow.client_id;
  if (!clientId) {
    return json({ error: "Missing client ID for Ahrefs reports table" }, 400);
  }

  const { data: reports, error: reportsError } = await supabase
    .from("ahrefs_reports")
    .select("*")
    .eq("tenant_id", tableRow.tenant_id)
    .eq("client_id", clientId)
    .order("report_date", { ascending: false });
  if (reportsError) {
    throw reportsError;
  }

  const reportsToUse = reportsForTarget(reports, config.target);
  const recordsToInsert = reportsToUse.flatMap((report) =>
    reportRecords(report, tableId, tableRow.tenant_id),
  );

  await supabase.from("crm_records").delete().eq("table_id", tableId);
  for (let i = 0; i < recordsToInsert.length; i += 500) {
    const { error: insertError } = await supabase
      .from("crm_records")
      .insert(recordsToInsert.slice(i, i + 500));
    if (insertError) {
      throw insertError;
    }
  }

  const syncedAt = new Date().toISOString();
  await supabase
    .from("crm_tables")
    .update({
      last_sync_at: syncedAt,
      integration_settings: {
        ...(settings && typeof settings === "object" && !Array.isArray(settings)
          ? settings
          : {}),
        last_sync_at: syncedAt,
      },
    })
    .eq("id", tableId);

  return json({
    success: true,
    recordsCount: recordsToInsert.length,
    reportsCount: reportsToUse.length,
  });
}
