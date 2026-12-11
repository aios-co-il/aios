/** The cell text with surrounding and repeated spaces removed. */
export function normalize(value: unknown) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

/** A header cell in a comparable form: no quotes or geresh, lower case. */
export function normalizeHeader(value: unknown) {
  return normalize(value)
    .replace(/["'׳״]/g, "")
    .toLowerCase();
}

/** A client name in a comparable form, so sheet names match AIOS clients. */
export function normalizeClientName(value: unknown) {
  return normalize(value)
    .replace(/["'׳״.,()-]/g, "")
    .toLowerCase();
}

/** The first day of the month a sheet named like "חודש 3" covers, in the current year; empty when the name has no month. */
export function sourceMonthFromSheet(sheetName: string) {
  const match = sheetName.match(/חודש\s*0?([1-9]|1[0-2])/);
  if (!match) {
    return "";
  }
  const month = Number(match[1]);
  const year = new Date().getFullYear();
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/** The source month in Hebrew ("מרץ 2026"), or "ללא תאריך". */
export function formatSourceMonth(value: string | null) {
  if (!value) {
    return "ללא תאריך";
  }
  return new Intl.DateTimeFormat("he-IL", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

/** The value of the first column whose header contains one of the aliases. */
export function readCell(
  record: Record<string, unknown>,
  aliases: Array<string>,
) {
  const entry = Object.entries(record).find(([key]) =>
    aliases.some((alias) => normalizeHeader(key).includes(alias)),
  );
  return normalize(entry?.[1]);
}

/** Whether the text is an absolute http or https address. */
export function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
