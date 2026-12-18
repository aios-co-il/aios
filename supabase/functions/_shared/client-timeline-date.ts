const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_POSTGRES_DATE_YEAR = 1;
const MAX_POSTGRES_DATE_YEAR = 9999;

/** True for YYYY-MM-DD that names a real calendar day in Postgres' date range. */
export function isStrictClientTimelineDate(value: string): boolean {
  if (!ISO_DATE.test(value)) {
    return false;
  }
  const year = Number(value.slice(0, 4));
  if (
    !Number.isInteger(year) ||
    year < MIN_POSTGRES_DATE_YEAR ||
    year > MAX_POSTGRES_DATE_YEAR
  ) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** DB value for an optional start/end field; empty and whitespace clear the column. */
export function normalizeClearableClientDate(
  value: string | null | undefined,
): string | null {
  if (value == null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === "" ? null : trimmed;
}

/** Rejects non-ISO dates; null and whitespace clear. Undefined means the field was omitted. */
export function parseClientTimelineDateArg(
  value: string | null | undefined,
  field: "start_date" | "end_date",
): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  const normalized = normalizeClearableClientDate(value);
  if (normalized === null) {
    return null;
  }
  if (!isStrictClientTimelineDate(normalized)) {
    throw new Error(
      `${field} must be YYYY-MM-DD (for example 2026-02-01); received ${JSON.stringify(value)}`,
    );
  }
  return normalized;
}

/** Lexicographic compare is safe for ISO calendar dates. */
export function clientTimelineRangeValid(
  start: string | null,
  end: string | null,
): boolean {
  if (!start || !end) {
    return true;
  }
  return end >= start;
}
