/** Hours Israel is ahead of UTC right now (2 in winter, 3 in summer). */
export function israelOffsetHours(now = new Date()): number {
  const local = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }),
  );
  const utc = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
  return Math.round((local.getTime() - utc.getTime()) / 3_600_000);
}

/** Daily UTC cron for an "HH:MM" Israel time, or null when it does not parse. */
export function dailyCronFromIsraelTime(value: string): string | null {
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) {
    return null;
  }
  const utcHour = (h - israelOffsetHours() + 24) % 24;
  return `${m} ${utcHour} * * *`;
}

/** A run time in Israel time, as the job history lists it. */
export function israelDateTime(iso: string) {
  return new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
}

/** The next run as a short Israel weekday and time. */
export function israelNextRun(next: string | number | Date) {
  return new Date(next).toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
