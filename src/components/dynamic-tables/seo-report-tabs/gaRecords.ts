/** A GA crm_records row as the SEO report passes it on. */
export interface GaRecord {
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- GA dashboards read loose report fields
  data: Record<string, any>;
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
