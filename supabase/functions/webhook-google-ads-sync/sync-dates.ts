// Date helpers for the Google Ads sync webhook: rows arrive with dates in
// several formats and may be limited to a start/end range.

/** A sync date as YYYY-MM-DD, or "" when it cannot be read. */
export function normalizeDate(value: unknown): string {
  if (!value) {
    return "";
  }
  const raw = String(value).trim();
  if (!raw) {
    return "";
  }

  // Already ISO-like date
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const ddmmyyyy = raw.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm}-${dd}`;
  }

  // YYYY/MM/DD
  const yyyymmdd = raw.match(/^(\d{4})[/](\d{2})[/](\d{2})$/);
  if (yyyymmdd) {
    const [, yyyy, mm, dd] = yyyymmdd;
    return `${yyyy}-${mm}-${dd}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return parsed.toISOString().slice(0, 10);
}

/** Whether a YYYY-MM-DD date falls inside the optional sync range. */
export function isWithinRange(
  dateStr: string,
  start?: string,
  end?: string,
): boolean {
  if (!start && !end) {
    return true;
  }
  if (!dateStr) {
    return false;
  }
  if (start && dateStr < start) {
    return false;
  }
  if (end && dateStr > end) {
    return false;
  }
  return true;
}
