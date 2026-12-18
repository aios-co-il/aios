/** Sheet cell dates as the import reads them: DD/MM/YY(YY), DD-MM-YYYY, DD.MM.YYYY, ISO, or a Hebrew month name. */

const hebrewMonths: Record<string, number> = {
  ינואר: 1,
  פברואר: 2,
  מרץ: 3,
  אפריל: 4,
  מאי: 5,
  יוני: 6,
  יולי: 7,
  אוגוסט: 8,
  ספטמבר: 9,
  אוקטובר: 10,
  נובמבר: 11,
  דצמבר: 12,
};

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function parseDate(val: string): string | null {
  if (!val) {
    return null;
  }

  const strVal = String(val).trim();
  if (!strVal) {
    return null;
  }

  // Helper function to validate year is reasonable (1900-2100)
  function isValidYear(year: number): boolean {
    return year >= 1900 && year <= 2100;
  }

  // Try DD/MM/YY or DD/MM/YYYY format
  const slashParts = strVal.split("/");
  if (slashParts.length === 3) {
    const day = parseInt(slashParts[0], 10);
    const month = parseInt(slashParts[1], 10);
    let year = parseInt(slashParts[2], 10);

    // Convert 2-digit year
    if (year < 100) {
      year = year > 50 ? 1900 + year : 2000 + year;
    }

    if (
      isValidYear(year) &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= 31
    ) {
      const d = new Date(year, month - 1, day);
      if (!isNaN(d.getTime()) && d.getFullYear() === year) {
        return `${year}-${pad2(month)}-${pad2(day)}`;
      }
    }
  }

  // Try DD-MM-YYYY or DD.MM.YYYY format
  const otherParts = strVal.split(/[-.]/).filter((p) => p);
  if (otherParts.length === 3) {
    const day = parseInt(otherParts[0], 10);
    const month = parseInt(otherParts[1], 10);
    const year = parseInt(otherParts[2], 10);

    if (
      isValidYear(year) &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= 31
    ) {
      const d = new Date(year, month - 1, day);
      if (!isNaN(d.getTime()) && d.getFullYear() === year) {
        return `${year}-${pad2(month)}-${pad2(day)}`;
      }
    }
  }

  // Try ISO format (YYYY-MM-DD)
  const isoMatch = strVal.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);

    if (
      isValidYear(year) &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= 31
    ) {
      const d = new Date(year, month - 1, day);
      if (!isNaN(d.getTime())) {
        return `${year}-${pad2(month)}-${pad2(day)}`;
      }
    }
  }

  // Try Hebrew month format, e.g. "מאי 3, 2026"
  const hebrewMonthMatch = strVal.match(/^([א-ת]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (hebrewMonthMatch) {
    const month = hebrewMonths[hebrewMonthMatch[1]];
    const day = parseInt(hebrewMonthMatch[2], 10);
    const year = parseInt(hebrewMonthMatch[3], 10);
    if (month && isValidYear(year) && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, month - 1, day));
      if (!isNaN(d.getTime()) && d.getUTCFullYear() === year) {
        return `${year}-${pad2(month)}-${pad2(day)}`;
      }
    }
  }

  // Don't use generic Date() parsing - it produces weird results
  return null;
}

export function parseCreatedAt(val: string): string | null {
  if (!val) {
    return null;
  }
  const strVal = String(val).trim();
  if (!strVal) {
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(strVal)) {
    const parsed = new Date(strVal);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }

  const dateOnly = parseDate(strVal);
  return dateOnly ? `${dateOnly}T00:00:00Z` : null;
}
