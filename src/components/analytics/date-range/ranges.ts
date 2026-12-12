import {
  format,
  subDays,
  startOfDay,
  endOfDay,
  startOfWeek,
  startOfMonth,
  endOfMonth,
  subMonths,
  subYears,
} from "date-fns";
import { he } from "date-fns/locale";

export type DatePreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "7_days"
  | "14_days"
  | "30_days"
  | "this_month"
  | "last_month"
  | "3_months"
  | "3_months_calendar"
  | "year"
  | "all_time"
  | "custom";

/** A date range, both ends inclusive. */
export interface DateRange {
  start: Date;
  end: Date;
}

/** The menu's presets, in order, with their Hebrew labels. */
export const presets: Array<{ key: DatePreset; label: string }> = [
  { key: "today", label: "היום" },
  { key: "yesterday", label: "אתמול" },
  { key: "this_week", label: "השבוע" },
  { key: "7_days", label: "7 ימים אחרונים" },
  { key: "14_days", label: "14 ימים אחרונים" },
  { key: "30_days", label: "30 ימים אחרונים" },
  { key: "this_month", label: "החודש הנוכחי" },
  { key: "last_month", label: "חודש שעבר" },
  { key: "3_months", label: "3 חודשים אחרונים" },
  { key: "3_months_calendar", label: "3 חודשים קלנדריים" },
  { key: "year", label: "שנה אחרונה" },
  { key: "all_time", label: "כל הזמן" },
];

/** The range a preset names, relative to now (local days). */
export function getDateRangeFromPreset(preset: DatePreset): DateRange {
  const now = new Date();

  switch (preset) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "yesterday": {
      const yesterday = subDays(now, 1);
      return { start: startOfDay(yesterday), end: endOfDay(yesterday) };
    }
    case "this_week":
      return {
        start: startOfWeek(now, { weekStartsOn: 0 }),
        end: endOfDay(now),
      };
    case "7_days":
      return { start: startOfDay(subDays(now, 6)), end: endOfDay(now) };
    case "14_days":
      return { start: startOfDay(subDays(now, 13)), end: endOfDay(now) };
    case "30_days":
      return { start: startOfDay(subDays(now, 29)), end: endOfDay(now) };
    case "this_month":
      return { start: startOfMonth(now), end: endOfDay(now) };
    case "last_month": {
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    }
    case "3_months":
      return { start: startOfDay(subDays(now, 89)), end: endOfDay(now) };
    case "3_months_calendar":
      return { start: startOfMonth(subMonths(now, 2)), end: endOfDay(now) };
    case "year":
      return { start: startOfDay(subYears(now, 1)), end: endOfDay(now) };
    case "all_time":
      return { start: startOfDay(new Date(2000, 0, 1)), end: endOfDay(now) };
    default:
      return { start: startOfDay(subDays(now, 6)), end: endOfDay(now) };
  }
}

/** The same number of days just before the range. */
export function getComparisonRange(range: DateRange): DateRange {
  const diff = range.end.getTime() - range.start.getTime();
  const daysInRange = Math.ceil(diff / (1000 * 60 * 60 * 24));

  return {
    start: startOfDay(subDays(range.start, daysInRange)),
    end: endOfDay(subDays(range.start, 1)),
  };
}

/** The menu button's text: the preset's label, or the custom days. */
export function selectedLabel(
  selectedPreset: DatePreset,
  customStart: Date | undefined,
  customEnd: Date | undefined,
) {
  if (selectedPreset === "custom") {
    if (!customStart || !customEnd) {
      return "בחר תאריכים";
    }
    return `${format(customStart, "dd/MM/yy", { locale: he })} - ${format(customEnd, "dd/MM/yy", { locale: he })}`;
  }
  return (
    presets.find((p) => p.key === selectedPreset)?.label || "7 ימים אחרונים"
  );
}
