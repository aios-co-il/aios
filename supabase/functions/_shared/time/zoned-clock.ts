/** The one reading of a wall clock in a time zone; Israel time by default. */

export const APP_TIME_ZONE = "Asia/Jerusalem";

export type ZonedClock = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

/** The wall clock in `timeZone` at `date`, hours 0-23. */
export function zonedClock(date: Date, timeZone = APP_TIME_ZONE): ZonedClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  function get(type: Intl.DateTimeFormatPartTypes): number {
    return Number(parts.find((p) => p.type === type)?.value || 0);
  }
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** How far `timeZone` is ahead of UTC at `date`, in ms. */
export function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const c = zonedClock(date, timeZone);
  const asUtc = Date.UTC(
    c.year,
    c.month - 1,
    c.day,
    c.hour,
    c.minute,
    c.second,
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}
