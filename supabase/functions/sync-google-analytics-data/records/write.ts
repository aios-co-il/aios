import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { GaTable } from "../table.ts";
import type { AnalyticsRecord } from "./analytics-records.ts";

/** Rows per insert, to stay under the request payload limit. */
const BATCH_SIZE = 200;

/** Inserts the records in batches; the first failed batch fails the sync. */
export async function insertRecords(
  supabase: DbClient,
  records: Array<AnalyticsRecord>,
): Promise<void> {
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);
    const { error: insertError } = await supabase
      .from("crm_records")
      .insert(batch);

    if (insertError) {
      console.error(
        `Error inserting batch ${i / BATCH_SIZE + 1}:`,
        insertError,
      );
      throw insertError;
    }
  }
}

/** Stamps the table's last sync time, on the row and in its settings. */
export async function markSynced(
  supabase: DbClient,
  table: GaTable,
): Promise<void> {
  await supabase
    .from("crm_tables")
    .update({
      last_sync_at: new Date().toISOString(),
      integration_settings: {
        ...table.settings,
        last_sync_at: new Date().toISOString(),
      },
    })
    .eq("id", table.id);
}
