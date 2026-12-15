import { addMonths, format, parse } from "date-fns";
import { he } from "date-fns/locale";

/** The row key of money with no agency. */
export const UNASSIGNED = "__unassigned__";

/** Shekels, rounded, with thousands separators. */
export function fmt(n: number): string {
  return `₪${Math.round(n).toLocaleString()}`;
}

/** The yyyy-MM key of a date's month. */
export function monthKey(d: Date): string {
  return format(d, "yyyy-MM");
}

/** A month key as "Month yyyy" in Hebrew. */
export function monthLabel(key: string): string {
  return format(parseMonth(key), "MMMM yyyy", { locale: he });
}

/** The first day of a month key. */
export function parseMonth(key: string): Date {
  return parse(key, "yyyy-MM", new Date());
}

/** The month key some months before or after. */
export function shiftMonth(key: string, months: number): string {
  return monthKey(addMonths(parseMonth(key), months));
}

/** The name an agency's row shows; money without an agency gets its own row. */
export function agencyName(
  id: string | null,
  agencyById: Record<string, { name: string } | undefined>,
): string {
  return id ? agencyById[id]?.name || "—" : "ללא סוכנות";
}
