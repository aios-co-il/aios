import { addDays, addMonths, startOfMonth } from "date-fns";

import type { ViewMode } from "./viewMode";

export interface BoardDateRange {
  start: Date;
  end: Date;
}

/** The seven days the weekly view shows, starting from the current date. */
export function weekDaysFrom(currentDate: Date): Array<Date> {
  return Array.from({ length: 7 }, (_, i) => addDays(currentDate, i));
}

/** The dates the current view covers: one day, seven days or the month. */
export function resolveBoardDateRange(
  viewMode: ViewMode,
  currentDate: Date,
): BoardDateRange {
  if (viewMode === "daily") {
    return { start: currentDate, end: currentDate };
  } else if (viewMode === "monthly") {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = addDays(addMonths(monthStart, 1), -1);
    return { start: monthStart, end: monthEnd };
  } else {
    // Weekly - 7 days from current date
    return { start: currentDate, end: addDays(currentDate, 6) };
  }
}

/** Moves the current date one view period back (-1) or forward (1). */
export function shiftBoardDate(
  viewMode: ViewMode,
  date: Date,
  direction: 1 | -1,
): Date {
  if (viewMode === "daily") {
    return addDays(date, direction);
  } else if (viewMode === "weekly") {
    return addDays(date, 7 * direction);
  } else {
    return addMonths(date, direction);
  }
}
