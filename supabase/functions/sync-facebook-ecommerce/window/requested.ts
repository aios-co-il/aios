/* eslint-disable @typescript-eslint/no-explicit-any */
import { resolveManualSyncWindow } from "../../_shared/ads-sync/requested-window.ts";
import { toDateString } from "../../_shared/report-sync-window.ts";
import { configuredRange } from "./configured-range.ts";

/**
 * The window to sync. A body window (the report screen's range, 30 days per
 * request, or a cron's catch-up slice) is fetched as given; without one,
 * `date_range` is widened to the legacy 120-day pull.
 */
export function requestedWindow(
  requestBody: any,
  dateRange: string,
  caller: { internalCron: boolean },
) {
  const now = new Date();
  const { since, until } = configuredRange(dateRange, now);
  return resolveManualSyncWindow(
    { start_date: requestBody.start_date, end_date: requestBody.end_date },
    {
      configured: {
        startDate: toDateString(since),
        endDate: toDateString(until),
      },
      internal: caller.internalCron,
      now,
    },
  );
}
