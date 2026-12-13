/** The monthly calendar's cells: the month's days, padded to whole Sunday-first weeks. */
import { eachDayOfInterval, endOfMonth, startOfMonth } from "date-fns";

export const WEEKDAYS = [
  "ראשון",
  "שני",
  "שלישי",
  "רביעי",
  "חמישי",
  "שישי",
  "שבת",
];

/** The month of `currentDate`, with `null` for the blank cells before and after it. */
export function monthGridDays(currentDate: Date): Array<Date | null> {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Pad the beginning of the month to start on Sunday
  const calendarDays: Array<Date | null> = [
    ...Array(monthStart.getDay()).fill(null),
    ...days,
  ];

  // Pad end to complete the last week
  const remainingDays = (7 - (calendarDays.length % 7)) % 7;
  for (let i = 0; i < remainingDays; i++) {
    calendarDays.push(null);
  }
  return calendarDays;
}
