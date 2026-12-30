/** A wall-clock time of a named zone as UTC: how Google Ads reports its change times. */
import { timeZoneOffsetMs } from "./zoned-clock.ts";

/** "2026-12-06 10:54:00.123456" in `timeZone` as an ISO UTC time, or null when unreadable. */
export function zonedToUtc(local: string, timeZone: string): string | null {
  const match = local.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/,
  );
  if (!match) {
    return null;
  }
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  // The offset at the guessed instant, then again at the corrected one, so a time next to a
  // daylight-saving switch lands on the right side of it.
  const first = asUtc - timeZoneOffsetMs(new Date(asUtc), timeZone);
  const utc = asUtc - timeZoneOffsetMs(new Date(first), timeZone);
  return new Date(utc).toISOString();
}
