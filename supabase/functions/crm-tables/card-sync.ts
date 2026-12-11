import { syncClientCardFromReportTable } from "../_shared/client-report-sync.ts";
import type { Db } from "./clients.ts";

/** Copies a report table's account id to its client card; a failure is logged only. */
export async function syncClientCardAfterTableChange(
  adminClient: () => Db,
  tableRow: Record<string, unknown> | null | undefined,
) {
  if (!tableRow?.client_id || !tableRow?.integration_type) {
    return;
  }
  try {
    await syncClientCardFromReportTable(adminClient(), tableRow);
  } catch (err) {
    console.error("[crm-tables] client card sync failed:", err);
  }
}
