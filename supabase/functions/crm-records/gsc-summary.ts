import { aggregateGscQueryRows } from "../_shared/gscPosition.ts";

/** A stored Search Console row: one query on one day. */
export type GscRecord = { id: string; data?: Record<string, unknown> | null };

/**
 * The `aggregated=search_console` answer: every query summed over its days,
 * most impressions first (the client filters and searches), with table totals.
 */
export function searchConsoleSummary(records: Array<GscRecord>) {
  // Impression-weighted position. A day with position 0 is not a rank and
  // must not pull the average into the top 20.
  const queries = aggregateGscQueryRows(
    records.map((record) => ({
      query: (record.data?.query as string) || "",
      clicks: record.data?.clicks,
      impressions: record.data?.impressions,
      position: record.data?.position,
    })),
  );
  queries.sort((a, b) => b.impressions - a.impressions);

  const clicks = queries.reduce((sum, q) => sum + q.clicks, 0);
  const impressions = queries.reduce((sum, q) => sum + q.impressions, 0);
  const totals = {
    clicks,
    impressions,
    avgCtr: impressions > 0 ? clicks / impressions : 0,
    firstPageQueries: queries.filter((q) => q.position <= 10 && q.position > 0)
      .length,
    totalQueries: queries.length,
  };
  return { queries, totals, totalRecords: records.length };
}
