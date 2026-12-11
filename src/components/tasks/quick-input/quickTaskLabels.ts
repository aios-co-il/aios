import { format } from "date-fns";
import { he } from "date-fns/locale";

/** Items whose name contains the search, case-insensitive; all when it is blank. */
export function filterByName<T>(
  items: Array<T> | undefined,
  search: string,
  nameOf: (item: T) => string,
): Array<T> {
  if (!items) {
    return [];
  }
  if (!search.trim()) {
    return items;
  }
  const q = search.toLowerCase();
  return items.filter((item) => nameOf(item).toLowerCase().includes(q));
}

export function executionLabelFor(
  date: Date | undefined,
  time: string | null,
): string {
  return date
    ? format(date, "dd/MM", { locale: he }) + (time ? ` ${time}` : "")
    : "תאריך ביצוע";
}

export function targetLabelFor(date: Date | undefined): string {
  return date ? format(date, "dd/MM", { locale: he }) : "תאריך יעד";
}
