import { format, subMonths } from "date-fns";
import { he } from "date-fns/locale";
// A non-active client counts as "active in the selected month" only when it
// has an explicit end_date inside/after that month. Without an end_date we
// can't claim it was active then — otherwise every paused/ended client
// without an end_date leaks into every month.

/** Apply the existing start/end-date rule for the selected accounting month. */
export function wasActiveInMonth(
  client: { end_date: string | null; start_date: string | null },
  monthRange: { monthStart: Date; monthEnd: Date },
) {
  const { monthStart, monthEnd } = monthRange;
  if (!client.end_date) {
    return false;
  }
  const ed = new Date(client.end_date);
  if (ed < monthStart) {
    return false;
  }
  if (client.start_date) {
    const sd = new Date(client.start_date);
    if (sd >= monthEnd) {
      return false;
    }
  }
  return true;
}

/** The twelve month options shown by the accounting page. */
export function getMonthOptions() {
  const months = [];
  for (let i = 0; i < 12; i++) {
    const date = subMonths(new Date(), i);
    months.push({
      value: format(date, "yyyy-MM"),
      label: format(date, "MMMM yyyy", { locale: he }),
    });
  }
  return months;
}
