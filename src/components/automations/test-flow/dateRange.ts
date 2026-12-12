import { startOfDay, subDays } from "date-fns";
import type { DateFilter, DateRange } from "./types";

/** The created_at window of a range: from local midnight, `to` exclusive. */
export function getDateFilter(
  range: DateRange,
  customFrom?: Date,
  customTo?: Date,
): DateFilter {
  const now = new Date();
  switch (range) {
    case "today":
      return { from: startOfDay(now).toISOString(), to: undefined };
    case "yesterday":
      return {
        from: startOfDay(subDays(now, 1)).toISOString(),
        to: startOfDay(now).toISOString(),
      };
    case "last_week":
      return { from: startOfDay(subDays(now, 7)).toISOString(), to: undefined };
    case "custom":
      return {
        from: customFrom
          ? startOfDay(customFrom).toISOString()
          : startOfDay(subDays(now, 7)).toISOString(),
        to: customTo
          ? startOfDay(subDays(customTo, -1)).toISOString()
          : undefined,
      };
  }
}
