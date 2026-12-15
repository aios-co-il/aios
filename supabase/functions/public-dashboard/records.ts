import {
  EVENT_REPORT_TYPES,
  type SharedRecordRow,
  fetchEventTotals,
  withFullEventTotals,
} from "./event-totals.ts";
import type { DashboardDb } from "./http.ts";
import type { ClientTable } from "./share.ts";
import {
  type TaggedRecord,
  metaLevelTables,
  readsCampaignRowsOnly,
  tagTableRecords,
} from "./table-records.ts";
import { fetchWindowRecords } from "./window-records.ts";

/** The report window; null bounds are open. */
export type RecordWindow = { startDate: string | null; endDate: string | null };

/**
 * The tables whose records the link reads. With both Facebook tables, the
 * insights one is skipped so spend, impressions and clicks count once; the
 * Meta levels read keeps only Meta tables.
 */
export function tablesToRead(
  allTables: Array<ClientTable>,
  metaLevels: boolean,
): Array<ClientTable> {
  const hasFbEcommerce = allTables.some(
    (t) => t.integration_type === "facebook_ecommerce",
  );
  const hasFbInsights = allTables.some(
    (t) => t.integration_type === "facebook_insights",
  );
  const dedupedTables =
    hasFbEcommerce && hasFbInsights
      ? allTables.filter((t) => t.integration_type !== "facebook_insights")
      : allTables;
  return metaLevels ? metaLevelTables(dedupedTables) : dedupedTables;
}

/** Every table's records in the window, read in parallel and tagged with their table. */
export async function fetchDashboardRecords(
  supabase: DashboardDb,
  tables: Array<ClientTable>,
  window: RecordWindow,
  metaLevels: boolean,
): Promise<Array<TaggedRecord>> {
  const perTable = await Promise.all(
    tables.map((table) =>
      fetchTableRecords(supabase, table, window, metaLevels),
    ),
  );
  return perTable.flat();
}

/**
 * One table's records, filtered to the window in the query (window-records.ts)
 * so a cap never drops the window's oldest days, and for Meta tables to the
 * rows the dashboards sum unless this is the Meta levels read (table-records.ts).
 */
async function fetchTableRecords(
  supabase: DashboardDb,
  table: ClientTable,
  window: RecordWindow,
  metaLevels: boolean,
): Promise<Array<TaggedRecord>> {
  const tableRecords = await fetchWindowRecords(
    (filter, from, to) => {
      let query = supabase
        .from("crm_records")
        .select("id, data, created_at")
        .eq("table_id", table.id);
      if (filter) {
        query = query.or(filter);
      }
      return query
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to);
    },
    {
      tableId: table.id,
      startDate: window.startDate,
      endDate: window.endDate,
      campaignRowsOnly: readsCampaignRowsOnly(table, metaLevels),
      allLevels: metaLevels,
    },
  );

  // The site events tab sums the per-event rows, which can pass the cap
  // (the all-time read keeps the newest 4,000 rows only).
  const readRecords =
    table.integration_type === "google_analytics"
      ? withFullEventTotals(
          tableRecords,
          await fetchAllEventTotals(supabase, table.id, window),
        )
      : tableRecords;

  return tagTableRecords(table, readRecords);
}

/** Every per-event GA row in the window. */
function fetchAllEventTotals(
  supabase: DashboardDb,
  tableId: string,
  { startDate, endDate }: RecordWindow,
): Promise<Array<SharedRecordRow>> {
  return fetchEventTotals((from, to) => {
    let query = supabase
      .from("crm_records")
      .select("id, data, created_at")
      .eq("table_id", tableId)
      .in("data->>report_type", EVENT_REPORT_TYPES);
    if (startDate) {
      query = query.gte("data->>date", startDate);
    }
    if (endDate) {
      query = query.lte("data->>date", endDate);
    }
    return query.order("id").range(from, to);
  });
}
