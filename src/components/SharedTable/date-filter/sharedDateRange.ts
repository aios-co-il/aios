import { addDays, format } from "date-fns";
import { he } from "date-fns/locale";
import { SHARED_TABLE_DATE_FILTERS } from "@/lib/dashboardDateFilters";
import { MAX_CUSTOM_RANGE_DAYS } from "../../../../supabase/functions/_shared/share-links/request-range.ts";
import type { SharedDateSelection } from "../useSharedTableData";

/**
 * The first start day a picked end allows: public-table refuses a window
 * longer than MAX_CUSTOM_RANGE_DAYS, both ends counted.
 */
export function earliestStart(end: Date): Date {
  return addDays(end, -(MAX_CUSTOM_RANGE_DAYS - 1));
}

/** The last end day a picked start allows (see earliestStart). */
export function latestEnd(start: Date): Date {
  return addDays(start, MAX_CUSTOM_RANGE_DAYS - 1);
}

/** The trigger's text: the custom days or the preset's name. */
export function selectionLabel(value: SharedDateSelection): string {
  if (value.filter === "custom" && value.customStart && value.customEnd) {
    return `${shortDay(value.customStart)} - ${shortDay(value.customEnd)}`;
  }
  return (
    SHARED_TABLE_DATE_FILTERS.find((option) => option.value === value.filter)
      ?.label || "בחר טווח"
  );
}

/** A day as dd/MM/yy. */
function shortDay(date: Date): string {
  return format(date, "dd/MM/yy", { locale: he });
}
