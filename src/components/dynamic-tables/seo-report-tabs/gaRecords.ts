/** A GA crm_records row as the SEO report passes it on. */
export interface GaRecord {
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- GA dashboards read loose report fields
  data: Record<string, any>;
}

/**
 * Puts the aggregate rows first so they are always present, then the
 * crm-records rows, dropping aggregate rows already in the list.
 */
export function mergeGaRecords(
  base: unknown,
  aggregate: unknown,
): Array<GaRecord> {
  const rows = (Array.isArray(base) ? base : []) as Array<GaRecord>;
  const agg = (Array.isArray(aggregate) ? aggregate : []) as Array<GaRecord>;
  if (agg.length === 0) {
    return rows;
  }
  const existingIds = new Set(rows.map((row) => row.id));
  const newAgg = agg.filter((row) => !existingIds.has(row.id));
  return [...newAgg, ...rows];
}

/**
 * The date range a manual GA sync covers: the last 90 days, so a sync from
 * the SEO report never wipes historical data.
 */
export function gaSyncRange(now: Date): { startDate: string; endDate: string } {
  const endDate = now.toISOString().split("T")[0];
  const startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];
  return { startDate, endDate };
}
