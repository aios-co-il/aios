import { format } from "date-fns";

/** The lead date the leads screen's date range filters by. */
export type LeadDateField = "created_at" | "follow_up_date";

export const DEFAULT_LEAD_DATE_FIELD: LeadDateField = "created_at";

/** The labels the filters dialog shows for each date field. */
export const LEAD_DATE_FIELD_LABELS: Record<LeadDateField, string> = {
  created_at: "תאריך יצירה",
  follow_up_date: "תאריך לחזרה",
};

/** The date range filter; the days are the calendar days the user picked. */
export interface LeadDateRange {
  field: LeadDateField;
  start?: Date;
  end?: Date;
}

/** The query methods the range needs, as on a PostgREST filter builder. */
interface DateRangeQuery<Q> {
  gte: (column: string, value: string) => Q;
  lte: (column: string, value: string) => Q;
}

/** The last moment of the picked day, in the browser's time zone. */
export function endOfDayIso(date: Date): string {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy.toISOString();
}

/** The picked calendar day as the follow_up_date column stores it. */
function calendarDay(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/** True when the range limits leads. */
export function hasLeadDateRange(range: LeadDateRange): boolean {
  return range.start !== undefined || range.end !== undefined;
}

/**
 * Limits a leads query to the range: by creation time, or by follow-up day
 * ("תאריך לחזרה"), which is a calendar day with no time.
 */
export function applyLeadDateRange<Q extends DateRangeQuery<Q>>(
  query: Q,
  range: LeadDateRange,
): Q {
  let filtered = query;
  if (range.field === "follow_up_date") {
    if (range.start) {
      filtered = filtered.gte("follow_up_date", calendarDay(range.start));
    }
    if (range.end) {
      filtered = filtered.lte("follow_up_date", calendarDay(range.end));
    }
    return filtered;
  }
  if (range.start) {
    filtered = filtered.gte("created_at", range.start.toISOString());
  }
  if (range.end) {
    filtered = filtered.lte("created_at", endOfDayIso(range.end));
  }
  return filtered;
}

/** The same range as get_leads_by_stages / *_leads_by_tags arguments. */
export function leadDateRangeRpcParams(range: LeadDateRange): {
  p_start_date?: string;
  p_end_date?: string;
  p_follow_up_from?: string;
  p_follow_up_to?: string;
} {
  if (range.field === "follow_up_date") {
    return {
      p_follow_up_from: range.start ? calendarDay(range.start) : undefined,
      p_follow_up_to: range.end ? calendarDay(range.end) : undefined,
    };
  }
  return {
    p_start_date: range.start?.toISOString(),
    p_end_date: range.end ? endOfDayIso(range.end) : undefined,
  };
}

/** Reads a saved preset's date field; presets saved before it filter by creation. */
export function leadDateFieldFromPreset(preset: {
  dateField?: unknown;
}): LeadDateField {
  return preset.dateField === "follow_up_date"
    ? "follow_up_date"
    : DEFAULT_LEAD_DATE_FIELD;
}
