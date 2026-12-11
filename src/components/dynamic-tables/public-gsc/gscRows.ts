import {
  type GscAggregateRow,
  aggregateGscQueryRows,
  visibleGscPosition,
} from "@/lib/gscPosition";

/**
 * A stored Search Console row: one query on one day. `data` stays loose
 * because the shared SEO payload types its rows through these props.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- unchanged public prop type
export type GscRecord = { id: string; data: Record<string, any> };

export type GscDateFilter =
  "last_7_days" | "last_30_days" | "last_90_days" | "last_365_days" | "all";

export const DATE_FILTER_LABELS: Record<GscDateFilter, string> = {
  last_7_days: "7 ימים",
  last_30_days: "חודש אחרון",
  last_90_days: "3 חודשים",
  last_365_days: "שנה",
  all: "הכל",
};

const FILTER_DAYS: Record<Exclude<GscDateFilter, "all">, number> = {
  last_7_days: 7,
  last_30_days: 30,
  last_90_days: 90,
  last_365_days: 365,
};

/** The column the query table sorts by. */
export type GscSortColumn = "position" | "clicks" | "impressions" | "ctr";

/** The table shows at most this many queries. */
const MAX_ROWS = 200;

/**
 * Every query summed over the rows in the window, with totals. Undated rows
 * always count. Position 0 is not a rank and must not pull the average down.
 */
export function aggregateGscRecords(
  records: Array<GscRecord>,
  filter: GscDateFilter,
  now = new Date(),
) {
  const cutoff = cutoffDate(filter, now);
  const samples = [];
  for (const record of records) {
    const d = record.data || {};
    const date = (d.date || d.day || d.report_date) as string | undefined;
    if (cutoff && date && date < cutoff) {
      continue;
    }
    samples.push({
      query: String(d.query || d.keyword || "").trim(),
      clicks: d.clicks,
      impressions: d.impressions,
      position: d.position,
    });
  }
  const queries = aggregateGscQueryRows(samples);
  const clicks = queries.reduce((s, q) => s + q.clicks, 0);
  const impressions = queries.reduce((s, q) => s + q.impressions, 0);
  const totals = {
    clicks,
    impressions,
    avgCtr: impressions > 0 ? clicks / impressions : 0,
    firstPageQueries: queries.filter((q) => q.position > 0 && q.position <= 10)
      .length,
    totalQueries: queries.length,
  };
  return { queries, totals };
}

/**
 * The queries the table shows: matching the search, sorted, at most 200.
 * Queries without a visible position sort last either way.
 */
export function visibleGscQueries(
  queries: Array<GscAggregateRow>,
  search: string,
  sortBy: GscSortColumn,
  sortOrder: "asc" | "desc",
): Array<GscAggregateRow> {
  let rows = queries.slice();
  if (search.trim()) {
    const needle = search.toLowerCase();
    rows = rows.filter((r) => r.query.toLowerCase().includes(needle));
  }
  const sign = sortOrder === "desc" ? -1 : 1;
  rows.sort((a, b) => {
    if (sortBy !== "position") {
      return sign * (a[sortBy] - b[sortBy]);
    }
    const aShown = visibleGscPosition(a.query, a.position);
    const bShown = visibleGscPosition(b.query, b.position);
    if (aShown == null || bShown == null) {
      return aShown == null ? (bShown == null ? 0 : 1) : -1;
    }
    return sign * (aShown - bShown);
  });
  return rows.slice(0, MAX_ROWS);
}

/** The first date a filter keeps (YYYY-MM-DD, UTC), or null for all time. */
function cutoffDate(filter: GscDateFilter, now: Date): string | null {
  if (filter === "all") {
    return null;
  }
  const d = new Date(now);
  d.setDate(d.getDate() - FILTER_DAYS[filter]);
  return d.toISOString().split("T")[0];
}
