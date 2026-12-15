import { format, startOfDay, subDays, subMonths, subYears } from "date-fns";

/** Auto-sync schedules the table can record. */
export const scheduleOptions = [
  { value: "manual", label: "ידני בלבד" },
  { value: "hourly", label: "כל שעה" },
  { value: "daily_morning", label: "כל יום ב-08:00" },
  { value: "daily_evening", label: "כל יום ב-18:00" },
  { value: "weekly", label: "כל יום ראשון ב-08:00" },
];

/** Date ranges a webhook sync can ask Make.com for. */
export const dateRangeOptions = [
  { value: "last_7_days", label: "7 ימים אחרונים" },
  { value: "last_14_days", label: "14 ימים אחרונים" },
  { value: "last_30_days", label: "30 ימים אחרונים" },
  { value: "last_90_days", label: "3 חודשים אחרונים" },
  { value: "last_6_months", label: "6 חודשים אחרונים" },
  { value: "last_year", label: "שנה אחרונה" },
  { value: "custom", label: "מותאם אישית" },
];

/** A sync window as yyyy-MM-dd strings. */
export interface SyncDateRange {
  start_date: string;
  end_date: string;
}

/** Start of each preset window, counted back from today. */
const PRESET_START: Record<string, (today: Date) => Date> = {
  last_7_days: (d) => subDays(d, 7),
  last_14_days: (d) => subDays(d, 14),
  last_30_days: (d) => subDays(d, 30),
  last_90_days: (d) => subMonths(d, 3),
  last_6_months: (d) => subMonths(d, 6),
  last_year: (d) => subYears(d, 1),
};

/** Turns a preset into a window ending today; unknown presets mean 30 days. */
export function getDateRangeFromPreset(preset: string): SyncDateRange {
  const today = startOfDay(new Date());
  const start = (PRESET_START[preset] ?? PRESET_START.last_30_days)(today);
  return {
    start_date: format(start, "yyyy-MM-dd"),
    end_date: format(today, "yyyy-MM-dd"),
  };
}

/** The window to send: the custom dates when both are set, else the preset. */
export function resolveSyncDateRange(
  preset: string,
  customStart: Date | undefined,
  customEnd: Date | undefined,
): SyncDateRange {
  if (preset === "custom" && customStart && customEnd) {
    return {
      start_date: format(customStart, "yyyy-MM-dd"),
      end_date: format(customEnd, "yyyy-MM-dd"),
    };
  }
  return getDateRangeFromPreset(preset);
}
