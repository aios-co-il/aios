/** When a shared memory item was updated, as its readers see it. Pure. */

const FRESH_MS = 2 * 60 * 60 * 1000;
// Work that is really moving or waiting is touched more often than this.
const STALE_MS = 3 * 24 * 60 * 60 * 1000;

/** The item was updated in the last two hours, so it can stand in for a new check. */
export function isFresh(updatedAt: string, now: Date): boolean {
  return now.getTime() - new Date(updatedAt).getTime() <= FRESH_MS;
}

/** The item was not updated for three days, so open work it describes may long be finished. */
export function isStale(updatedAt: string, now: Date): boolean {
  return now.getTime() - new Date(updatedAt).getTime() > STALE_MS;
}

/** How long ago an item was updated, in Hebrew. */
export function ageText(updatedAt: string, now: Date): string {
  const minutes = Math.max(
    0,
    Math.round((now.getTime() - new Date(updatedAt).getTime()) / 60000),
  );
  if (minutes < 60) {
    return `עודכן לפני ${minutes} דק'`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `עודכן לפני ${hours} שע'`;
  }
  return `עודכן לפני ${Math.round(hours / 24)} ימים`;
}

/** "10.12 08:00" in Israel time. */
export function jerusalemTime(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));

  /** The formatted value of one date part. */
  function part(type: string): string {
    return parts.find((entry) => entry.type === type)?.value ?? "";
  }

  return `${part("day")}.${part("month")} ${part("hour")}:${part("minute")}`;
}
