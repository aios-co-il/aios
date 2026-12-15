import { supabase } from "@/integrations/supabase/client";
import type { PulseCrmRecord, PulsePeriodBounds } from "./types";

const PULSE_RECORD_PAGE_SIZE = 1000;

const PULSE_RECORD_MAX_ROWS = 100_000;

const PULSE_TABLE_ID_CHUNK = 40;

async function fetchPulseCampaignRecordsChunk(
  tableIds: Array<string>,
  bounds: PulsePeriodBounds,
): Promise<Array<PulseCrmRecord>> {
  const rows: Array<PulseCrmRecord> = [];
  for (
    let from = 0;
    from < PULSE_RECORD_MAX_ROWS;
    from += PULSE_RECORD_PAGE_SIZE
  ) {
    const to = from + PULSE_RECORD_PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from("crm_records")
      .select("table_id, data")
      .in("table_id", tableIds)
      .filter("data->>date", "gte", bounds.prevStartDate)
      .filter("data->>date", "lte", bounds.endDate)
      .range(from, to);
    if (error) {
      throw error;
    }
    if (!data?.length) {
      break;
    }
    rows.push(...(data as Array<PulseCrmRecord>));
    if (data.length < PULSE_RECORD_PAGE_SIZE) {
      break;
    }
  }
  return rows;
}

/**
 * Paginated crm_records fetch (chunked by table_id).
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
