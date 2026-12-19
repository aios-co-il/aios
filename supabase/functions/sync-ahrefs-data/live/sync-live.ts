import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { AhrefsConfig } from "../config.ts";
import { json } from "../responses.ts";
import { apiRecords } from "./api-records.ts";
import { ahrefsRequest, normalizeTarget } from "./endpoint.ts";
import { ensureFields } from "./fields.ts";

/** Writes `records` in batches of 500; a failed batch is logged and skipped. */
async function insertRecords(
  supabase: DbClient,
  tableId: string,
  tenantId: string,
  records: Array<Json>,
): Promise<void> {
  const recordsToInsert = records.map((record) => ({
    table_id: tableId,
    tenant_id: tenantId,
    data: record,
  }));
  const batchSize = 500;
  for (let i = 0; i < recordsToInsert.length; i += batchSize) {
    const batch = recordsToInsert.slice(i, i + batchSize);
    const { error: insertError } = await supabase
      .from("crm_records")
      .insert(batch);
    if (insertError) {
      console.error("Error inserting records:", insertError);
    }
  }
}

/**
 * Syncs a table live from an Ahrefs Site Explorer report of today: adds
 * missing columns, replaces the records and stamps the sync time.
 */
export async function syncFromSiteExplorer(
  supabase: DbClient,
  tableId: string,
  tenantId: string,
  config: AhrefsConfig,
  ahrefsApiKey: string,
): Promise<Response> {
  const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const target = normalizeTarget(config.target ?? "");
  const { apiUrl, selectFields } = ahrefsRequest(config, target, date);

  const response = await fetch(apiUrl, {
    headers: {
      Authorization: `Bearer ${ahrefsApiKey}`,
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    const errorText = await response.text();
    console.error("Ahrefs API error:", errorText);
    return json(
      { error: "Ahrefs API error", details: errorText },
      response.status,
    );
  }

  const records = apiRecords(await response.json());
  await ensureFields(supabase, tableId, selectFields);
  await supabase.from("crm_records").delete().eq("table_id", tableId);
  await insertRecords(supabase, tableId, tenantId, records);
  await supabase
    .from("crm_tables")
    .update({
      last_sync_at: new Date().toISOString(),
      integration_settings: {
        ...config,
        last_sync_at: new Date().toISOString(),
      },
    })
    .eq("id", tableId);

  return json({
    success: true,
    recordsCount: records.length,
    message: `Synced ${records.length} records from Ahrefs`,
  });
}
