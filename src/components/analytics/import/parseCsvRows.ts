/** One day of a GA export, as read from the CSV. */
export interface ParsedRow {
  date: string;
  sessions?: number;
  users?: number;
  pageviews?: number;
  bounceRate?: number;
  avgDuration?: number;
}

/** Seconds of a duration like "02:30" or "2m 30s". */
export function parseDuration(duration: string): number {
  if (!duration) {
    return 0;
  }

  const colonMatch = duration.match(/(\d+):(\d+)/);
  if (colonMatch) {
    return parseInt(colonMatch[1]) * 60 + parseInt(colonMatch[2]);
  }

  const minsMatch = duration.match(/(\d+)\s*m/i);
  const secsMatch = duration.match(/(\d+)\s*s/i);

  let seconds = 0;
  if (minsMatch) {
    seconds += parseInt(minsMatch[1]) * 60;
  }
  if (secsMatch) {
    seconds += parseInt(secsMatch[1]);
  }

  return seconds;
}

/** The first column whose lowercased name passes the test. */
function columnOf(
  row: Record<string, string>,
  matches: (key: string) => boolean,
) {
  return Object.keys(row).find((k) => matches(k.toLowerCase()));
}

/** A whole number, 0 when unreadable, or undefined without the column. */
function intOf(row: Record<string, string>, key: string | undefined) {
  return key ? parseInt(row[key]) || 0 : undefined;
}

/** Rows with a date, mapped from English or Hebrew GA column names. */
export function parsedRowsOf(data: Array<Record<string, string>>) {
  const rows: Array<ParsedRow> = [];

  data.forEach((row) => {
    const dateKey = columnOf(
      row,
      (k) => k.includes("date") || k.includes("תאריך") || k === "day",
    );
    const sessionsKey = columnOf(
      row,
      (k) => k.includes("session") || k.includes("ביקורים"),
    );
    const usersKey = columnOf(
      row,
      (k) => k.includes("user") || k.includes("משתמשים"),
    );
    const pageviewsKey = columnOf(
      row,
      (k) => k.includes("pageview") || k.includes("צפיות"),
    );
    const bounceKey = columnOf(
      row,
      (k) => k.includes("bounce") || k.includes("נטישה"),
    );
    const durationKey = columnOf(
      row,
      (k) => k.includes("duration") || k.includes("זמן"),
    );

    if (dateKey && row[dateKey]) {
      rows.push({
        date: row[dateKey],
        sessions: intOf(row, sessionsKey),
        users: intOf(row, usersKey),
        pageviews: intOf(row, pageviewsKey),
        bounceRate: bounceKey ? parseFloat(row[bounceKey]) || 0 : undefined,
        avgDuration: durationKey ? parseDuration(row[durationKey]) : undefined,
      });
    }
  });

  return rows;
}
