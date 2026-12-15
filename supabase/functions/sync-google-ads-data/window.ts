import { resolveManualSyncWindow } from "../_shared/ads-sync/requested-window.ts";
import { toDateString } from "../_shared/report-sync-window.ts";
import { jsonResponse } from "./context.ts";

type ResolvedWindow = Extract<
  ReturnType<typeof resolveManualSyncWindow>,
  { ok: true }
>;

/**
 * The days to fetch. A body window (the report screen's range, 30 days per
 * request, or a cron's catch-up slice) is fetched as given; without one,
 * `date_range` is widened to the legacy 120-day pull. A bad window answers 400.
 */
export function syncWindowFor(
  tableId: string,
  dateRange: string,
  requested: { start_date?: string; end_date?: string },
  internal: boolean,
): ResolvedWindow | Response {
  const now = new Date();
  const { startDate, endDate } = configuredRange(dateRange, now);
  const resolvedWindow = resolveManualSyncWindow(
    { start_date: requested.start_date, end_date: requested.end_date },
    {
      configured: {
        startDate: toDateString(startDate),
        endDate: toDateString(endDate),
      },
      internal,
      now,
    },
  );
  if (!resolvedWindow.ok) {
    console.warn(
      `[sync-google-ads-data] rejected window for ${tableId}: ${resolvedWindow.error}`,
    );
    return jsonResponse({ error: resolvedWindow.error }, 400);
  }
  return resolvedWindow;
}

/** Days back from today for each rolling `date_range` (start = today − n). */
const DAYS_BACK: Record<string, number> = {
  last_7_days: 6,
  last_14_days: 14,
  last_30_days: 30,
  last_60_days: 60,
  last_90_days: 90,
  last_120_days: 120,
};

/** The table's configured `date_range` as local start and end dates (unknown: last 30 days). */
function configuredRange(
  dateRange: string,
  now: Date,
): { startDate: Date; endDate: Date } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const today = new Date(now);
  switch (dateRange) {
    case "today":
      return { startDate: new Date(y, m, d), endDate: today };
    case "yesterday":
      return {
        startDate: new Date(y, m, d - 1),
        endDate: new Date(y, m, d - 1),
      };
    case "this_week":
      return { startDate: new Date(y, m, d - now.getDay()), endDate: today };
    case "last_week": {
      const startOfThisWeek = new Date(y, m, d - now.getDay());
      const startDate = new Date(startOfThisWeek);
      startDate.setDate(startOfThisWeek.getDate() - 7);
      const endDate = new Date(startOfThisWeek);
      endDate.setDate(startOfThisWeek.getDate() - 1);
      return { startDate, endDate };
    }
    case "this_month":
      return { startDate: new Date(y, m, 1), endDate: today };
    default: {
      const daysBack = Object.hasOwn(DAYS_BACK, dateRange)
        ? DAYS_BACK[dateRange]
        : 30;
      return { startDate: new Date(y, m, d - daysBack), endDate: today };
    }
  }
}
