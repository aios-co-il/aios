/** The dates the reports cover. */
export type DateRange = { startDate: string; endDate: string };

/** The requested dates, defaulting to the 30 days up to today (UTC). */
export function reportDateRange(
  startDate?: string,
  endDate?: string,
): DateRange {
  const now = new Date();
  const actualEndDate = endDate || now.toISOString().split("T")[0];
  const actualStartDate =
    startDate ||
    new Date(now.setDate(now.getDate() - 30)).toISOString().split("T")[0];
  return { startDate: actualStartDate, endDate: actualEndDate };
}
