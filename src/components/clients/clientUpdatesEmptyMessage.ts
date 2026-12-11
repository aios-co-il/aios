export type DateRange = "week" | "month" | "all";

const RANGE_LABEL: Record<Exclude<DateRange, "all">, string> = {
  week: "בשבוע האחרון",
  month: "בחודש האחרון",
};

/** Says why the history is empty: a narrow range, filters, or no updates yet. */
export function clientUpdatesEmptyMessage(
  dateFilter: DateRange,
  filtersActive: boolean,
): string {
  if (filtersActive) {
    return "אין עדכונים התואמים לסינון";
  }
  if (dateFilter !== "all") {
    return `אין עדכונים ${RANGE_LABEL[dateFilter]}`;
  }
  return "אין עדיין עדכונים ללקוח הזה";
}
