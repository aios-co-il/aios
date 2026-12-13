/**
 * The days a table's `date_range` setting names, in the runtime's local
 * days. `until` is today unless the range ends earlier.
 */
export function configuredRange(
  dateRange: string,
  now: Date,
): { since: Date; until: Date } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const today = new Date(y, m, d);
  switch (dateRange) {
    case "today":
      return { since: new Date(y, m, d), until: today };
    case "yesterday":
      return { since: new Date(y, m, d - 1), until: new Date(y, m, d - 1) };
    case "this_week":
      return { since: new Date(y, m, d - now.getDay()), until: today };
    case "last_week":
      return lastWeek(now);
    case "last_7_days":
      return { since: new Date(y, m, d - 6), until: new Date(y, m, d) };
    case "last_14_days":
      return { since: new Date(y, m, d - 14), until: today };
    case "this_month":
      return { since: new Date(y, m, 1), until: today };
    case "last_60_days":
      return { since: new Date(y, m, d - 60), until: today };
    case "last_90_days":
      return { since: new Date(y, m, d - 90), until: today };
    case "last_120_days":
      return { since: new Date(y, m, d - 120), until: today };
    default:
      // last_30_days, and any range this sync does not know.
      return { since: new Date(y, m, d - 30), until: today };
  }
}

/** Sunday to Saturday of the week before this one. */
function lastWeek(now: Date): { since: Date; until: Date } {
  const startOfThisWeek = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - now.getDay(),
  );
  const since = new Date(startOfThisWeek);
  since.setDate(startOfThisWeek.getDate() - 7);
  const until = new Date(startOfThisWeek);
  until.setDate(startOfThisWeek.getDate() - 1);
  return { since, until };
}
