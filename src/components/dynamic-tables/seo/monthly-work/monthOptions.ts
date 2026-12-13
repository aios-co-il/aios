import { format, startOfMonth, subMonths } from "date-fns";
import { he } from "date-fns/locale";
import type { MonthOption } from "./monthlyWorkTypes";

/** The current month and the 11 before it, newest first. */
export function buildMonthOptions(): Array<MonthOption> {
  return Array.from({ length: 12 }, (_, i) => {
    const d = startOfMonth(subMonths(new Date(), i));
    return {
      value: format(d, "yyyy-MM-dd"),
      label: format(d, "MMMM yyyy", { locale: he }),
    };
  });
}

/**
 * Last calendar month: monthly client reports are usually for the month
 * that just closed.
 */
export function defaultMonth(options: Array<MonthOption>): string {
  return (
    options[1]?.value ||
    options[0]?.value ||
    format(startOfMonth(subMonths(new Date(), 1)), "yyyy-MM-dd")
  );
}
