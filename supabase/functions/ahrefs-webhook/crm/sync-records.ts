/**
 * Copies a saved report into the client's SEO table: the domain's table (else
 * the client's first Ahrefs table) loses its rows for the report date and gets
 * the report's rows, in batches of 500. Errors are logged, never thrown.
 */
// deno-lint-ignore-file no-explicit-any
import type { Db } from "../db.ts";
import { recordRows, reportKeywords } from "./record-rows.ts";
import { clientSeoTables, isDomainTable } from "./table.ts";

const BATCH_SIZE = 500;

/** The report's rows replace the table's rows for its date. */
export async function syncSeoRecords(
  supabase: Db,
  r: { tenantId: string; clientId: string; domain: string },
  reportData: unknown,
  reportDate: string | null,
): Promise<void> {
  try {
    const crmTables = await clientSeoTables(supabase, r.clientId);
    const matchingTable =
      crmTables?.find((t: any) => isDomainTable(t, r.domain)) ||
      (crmTables && crmTables.length > 0 ? crmTables[0] : null);
    if (!matchingTable) {
      return;
    }
    const crmTableId = matchingTable.id;
    const rd = (reportData as any) || {};
    const snapshot = rd.snapshot || {};
    const allKeywords = reportKeywords(rd);
    const reportDateVal = reportDate || new Date().toISOString().split("T")[0];

    await supabase
      .from("crm_records")
      .delete()
      .eq("table_id", crmTableId)
      .contains("data", { report_date: reportDateVal } as any);

    const crmRecords = recordRows(
      allKeywords,
      snapshot,
      { tableId: crmTableId, tenantId: r.tenantId, domain: r.domain },
      reportDateVal,
    );
    for (let i = 0; i < crmRecords.length; i += BATCH_SIZE) {
      await supabase
        .from("crm_records")
        .insert(crmRecords.slice(i, i + BATCH_SIZE));
    }
    console.log(
      `Auto-synced ${crmRecords.length} records to crm_records for table ${crmTableId}`,
    );
  } catch (e) {
    console.error("Error auto-syncing to crm_records:", e);
  }
}
