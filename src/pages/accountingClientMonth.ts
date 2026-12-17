// A non-active client counts as "active in the selected month" only when it
// has an explicit end_date inside/after that month. Without an end_date we
// can't claim it was active then — otherwise every paused/ended client
// without an end_date leaks into every month.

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
