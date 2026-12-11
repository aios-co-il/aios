import type { RecordCall } from "./call.ts";
import { getDateRange } from "./date-range.ts";
import { searchConsoleSummary } from "./gsc-summary.ts";
import { jsonResponse } from "./http.ts";
import { readAllPages } from "./record-pages.ts";
import {
  jsonDateFilter,
  type RecordsDateRange,
  recordsFilter,
} from "./records-filter.ts";

/** The most rows a plain GET returns. */
const MAX_ROWS = 100000;

/** A stored row as GET returns it. */
type StoredRecord = { id: string; data?: Record<string, unknown> | null };

/**
 * GET: a table's rows in the table's own tenant, after checking the caller
 * may read that table. `aggregated=search_console` answers per-query sums.
 */
export async function readRecords(call: RecordCall): Promise<Response> {
  const { db, userId, tenantId } = call;
  const params = new URL(call.req.url).searchParams;
  const tableId = params.get("table_id");
  if (!tableId) {
    return jsonResponse({ error: "table_id required" }, 400);
  }

  const { data: table, error: tableError } = await db
    .from("crm_tables")
    .select("tenant_id, agency_id, integration_type")
    .eq("id", tableId)
    .single();
  if (tableError || !table) {
    console.error("Table not found:", tableId);
    return jsonResponse({ error: "Table not found" }, 404);
  }

  const { data: hasAccess, error: accessError } = await db.rpc(
    "user_can_access_crm_table",
    { _user_id: userId, _table_id: tableId },
  );
  if (accessError || !hasAccess) {
    console.error(
      "Access denied: user tenant",
      tenantId,
      "cannot access table from tenant",
      table.tenant_id,
    );
    return jsonResponse({ error: "Access denied" }, 403);
  }

  const dateFilter = params.get("date_filter");
  const range: RecordsDateRange =
    dateFilter && dateFilter !== "all"
      ? getDateRange(
          dateFilter,
          params.get("date_from") || undefined,
          params.get("date_to") || undefined,
        )
      : { startDate: null, endDate: null };

  // The TABLE's tenant scopes the rows, not the caller's.
  const scope = { db, tableId, tenantId: table.tenant_id as string };
  if (params.get("aggregated") === "search_console") {
    const rows = await readRows(scope, jsonDateFilter(range));
    return jsonResponse(searchConsoleSummary(rows));
  }

  const filter = recordsFilter(range, {
    // `campaign`: an ads table's rows the dashboards sum only (records-filter.ts).
    level: params.get("level"),
    integrationType: table.integration_type,
  });
  const rows = await readRows(scope, filter, { newestFirst: true });
  rows.sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
  return jsonResponse(rows);
}

/**
 * A table's rows in one tenant, with an optional PostgREST `or` filter. The
 * plain read orders by creation, newest first, and stops at MAX_ROWS.
 */
function readRows(
  scope: { db: RecordCall["db"]; tableId: string; tenantId: string },
  filter: string | null,
  options: { newestFirst?: boolean } = {},
): Promise<Array<StoredRecord>> {
  return readAllPages<StoredRecord>(
    (from, to) => {
      let query = scope.db
        .from("crm_records")
        .select("id, data")
        .eq("table_id", scope.tableId)
        .eq("tenant_id", scope.tenantId);
      if (options.newestFirst) {
        query = query.order("created_at", { ascending: false });
      }
      query = query.range(from, to);
      return filter ? query.or(filter) : query;
    },
    options.newestFirst ? MAX_ROWS : undefined,
  );
}

/** A row's report date, or "" when it has none. */
function dateOf(record: StoredRecord): string {
  return (record.data?.date as string) || "";
}
