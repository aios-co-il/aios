import type { RecordsDateRange } from "./records-filter.ts";

const APP_TIME_ZONE = Deno.env.get("APP_TIME_ZONE") ?? "Asia/Jerusalem";

/** Rolling windows of whole days that end yesterday, by filter name. */
const ROLLING_DAYS: Record<string, number> = {
  // Rolling 7 full days ending yesterday matches GA4, Google Ads, Facebook,
  // DynamicTableView and the WooCommerce combined-dashboard totals.
  last_7_days: 7,
  last_9_days: 9,
  last_14_days: 14,
  last_30_days: 30,
  last_60_days: 60,
  last_70_days: 70,
  last_90_days: 90,
  last_120_days: 120,
  last_180_days: 180,
  last_365_days: 365,
};

/** The dates a GET date filter covers, in the app's time zone; nulls mean no limit. */
export function getDateRange(
  filter: string,
  customFrom?: string,
  customTo?: string,
): RecordsDateRange {
  const now = new Date();
  const today = dateInTimeZone(now);
  const dayOfWeek = weekdayInTimeZone(now);
  const rolling = ROLLING_DAYS[filter];
  if (rolling !== undefined) {
    return {
      startDate: shiftDate(today, -rolling),
      endDate: shiftDate(today, -1),
    };
  }
  switch (filter) {
    case "today":
      return { startDate: today, endDate: today };
    case "yesterday": {
      const yesterday = shiftDate(today, -1);
      return { startDate: yesterday, endDate: yesterday };
    }
    case "this_week":
      return { startDate: shiftDate(today, -dayOfWeek), endDate: today };
    case "last_week": {
      const endOfLastWeek = shiftDate(today, -(dayOfWeek + 1));
      return {
        startDate: shiftDate(endOfLastWeek, -6),
        endDate: endOfLastWeek,
      };
    }
    case "this_month":
      return { startDate: monthStart(today), endDate: today };
    case "last_month": {
      const endOfLastMonth = shiftDate(monthStart(today), -1);
      return { startDate: monthStart(endOfLastMonth), endDate: endOfLastMonth };
    }
    case "custom":
      if (customFrom && customTo) {
        return { startDate: customFrom, endDate: customTo };
      }
  }
  return { startDate: null, endDate: null };
}

/** The YYYY-MM-DD date of a moment in a time zone. */
function dateInTimeZone(date: Date, timeZone = APP_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Failed to resolve date parts for date filtering");
  }
  return `${year}-${month}-${day}`;
}

/** A YYYY-MM-DD date moved by whole days. */
function shiftDate(dateString: string, days: number): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  utcDate.setUTCDate(utcDate.getUTCDate() + days);
  return utcDate.toISOString().split("T")[0];
}

/** The first day of a YYYY-MM-DD date's month. */
function monthStart(dateString: string): string {
  return `${dateString.slice(0, 7)}-01`;
}

/** The weekday (0 = Sunday) of a moment in a time zone. */
function weekdayInTimeZone(date: Date, timeZone = APP_TIME_ZONE): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const index = weekdays.indexOf(weekday);
  return index === -1 ? 0 : index;
}
