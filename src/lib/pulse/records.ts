import { supabase } from "@/integrations/supabase/client";
import { jsonObject } from "@functions/_shared/pulse/json.ts";
import type { PulseCrmRecord, PulsePeriodBounds } from "./types";

/** The most rows PostgREST and the pulse_campaign_records RPC return per request. */
const PULSE_RECORD_PAGE_SIZE = 1000;

const PULSE_TABLE_ID_CHUNK = 40;

/** Every page of one chunk of tables; each page continues after the last row read. */
async function fetchPulseCampaignRecordsChunk(
  tableIds: Array<string>,
  bounds: PulsePeriodBounds,
): Promise<Array<PulseCrmRecord>> {
  const rows: Array<PulseCrmRecord> = [];
  let after: { table_id: string; day: string; id: string } | undefined;
  for (;;) {
    const { data, error } = await supabase.rpc("pulse_campaign_records", {
      p_table_ids: tableIds,
      p_from: bounds.prevStartDate,
      p_to: bounds.endDate,
      p_after_table_id: after?.table_id,
      p_after_day: after?.day,
      p_after_id: after?.id,
      p_limit: PULSE_RECORD_PAGE_SIZE,
    });
    if (error) {
      throw error;
    }
    rows.push(
      ...data.map((row) => ({
        table_id: row.table_id,
        data: jsonObject(row.data),
      })),
    );
    if (data.length < PULSE_RECORD_PAGE_SIZE) {
      return rows;
    }
    after = data.at(-1);
  }
}

/**
 * Campaign-level report rows of the tables inside the period, paginated through
 * the pulse_campaign_records RPC (chunked by table_id).
 * Avoids per-table edge-function calls (~20s for large agencies) and the old
 * single-query 20k row cap that dropped clients.
 */
export async function fetchPulseCampaignRecords(
  tableIds: Array<string>,
  bounds: PulsePeriodBounds,
): Promise<Array<PulseCrmRecord>> {
  if (!tableIds.length) {
    return [];
  }

  const chunks: Array<Array<string>> = [];
  for (
    let offset = 0;
    offset < tableIds.length;
    offset += PULSE_TABLE_ID_CHUNK
  ) {
    chunks.push(tableIds.slice(offset, offset + PULSE_TABLE_ID_CHUNK));
  }

  const chunkResults = await Promise.all(
    chunks.map((chunk) => fetchPulseCampaignRecordsChunk(chunk, bounds)),
  );
  return chunkResults.flat();
}
