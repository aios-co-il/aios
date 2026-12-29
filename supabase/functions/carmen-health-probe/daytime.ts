/** WhatsApp alerts go out from 07:00 to 21:00 in Israel; one that is due at night waits. */
const DAY_START_HOUR = 7;
const DAY_END_HOUR = 21;

/** Is it a time of day in Israel when a WhatsApp may go out? */
export function isDaytime(now: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  return hour >= DAY_START_HOUR && hour < DAY_END_HOUR;
}
