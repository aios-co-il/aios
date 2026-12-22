import {
  jerusalemWeekdayIndex,
  jerusalemYmd,
  shiftYmd,
} from "../calendarTimeZone.ts";
import { zonedClock } from "../time/zoned-clock.ts";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** No follow-up goes out sooner than this after the first message. */
export const FIRST_FOLLOW_UP_MS = HOUR_MS;

/** How long after the first message each follow-up goes out. */
const FOLLOW_UP_DELAYS = [FIRST_FOLLOW_UP_MS, DAY_MS, 3 * DAY_MS];

/** The step of a lead whose follow-ups are over. */
export const LAST_FOLLOW_UP = FOLLOW_UP_DELAYS.length;

/** A night and Shabbat can hold a follow-up this long; a later one is dropped, not caught up. */
const MAX_LATE_MS = 2 * DAY_MS;

/** A first message this old has no follow-up left to send, even one approved a day late. */
export const FOLLOW_UP_WINDOW_MS = 6 * DAY_MS;

/** Follow-ups held to the morning keep this distance from the one before them. */
const MIN_GAP_MS = 12 * HOUR_MS;

/** A lead who just got the meeting confirmation is not reminded in the same breath. */
const AFTER_BOOKING_MS = 3 * HOUR_MS;

const FRIDAY = 5;
const SHABBAT = 6;

/** Israel time: Sunday to Thursday 08:30-20:00, Friday 08:30-14:00, never on Shabbat. */
export function isSendingHour(now: number): boolean {
  const date = new Date(now);
  const weekday = jerusalemWeekdayIndex(date);
  const { hour, minute } = zonedClock(date);
  const time = hour + minute / 60;
  return (
    weekday !== SHABBAT && time >= 8.5 && time < (weekday === FRIDAY ? 14 : 20)
  );
}

/**
 * The follow-up (1 to 3) to send now, or null. When several came due while sending was held, only
 * the latest goes out.
 */
export function dueFollowUp(
  texts: Array<string | null>,
  lead: { done: number; firstSentAt: number; lastSentAt: number },
  now: number,
): number | null {
  const age = now - lead.firstSentAt;
  const due = FOLLOW_UP_DELAYS.findLastIndex(
    (delay, index) => texts[index] && age >= delay,
  );
  const step = due + 1;
  const gap = step === 1 ? HOUR_MS : MIN_GAP_MS;
  return step > lead.done &&
    age - FOLLOW_UP_DELAYS[due] <= MAX_LATE_MS &&
    now - lead.lastSentAt >= gap
    ? step
    : null;
}

/** The meeting dates a lead is reminded of today: tomorrow's, and on Friday Sunday's too. */
export function reminderDates(now: number): Array<string> {
  const date = new Date(now);
  const today = jerusalemYmd(date);
  return jerusalemWeekdayIndex(date) === FRIDAY
    ? [shiftYmd(today, 1), shiftYmd(today, 2)]
    : [shiftYmd(today, 1)];
}

/** Was the meeting set long enough ago to remind of it? */
export function isBookingSettled(setAt: string | null, now: number): boolean {
  return !setAt || now - Date.parse(setAt) >= AFTER_BOOKING_MS;
}

/** "מחר, יום שלישי 23.12", or "ביום ראשון 27.12" when the meeting is not tomorrow. */
export function meetingDay(ymd: string, now: number): string {
  const day = new Date(`${ymd}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    timeZone: "UTC",
  }).format(day);
  const label = `${weekday} ${day.getUTCDate()}.${day.getUTCMonth() + 1}`;
  const tomorrow = shiftYmd(jerusalemYmd(new Date(now)), 1);
  return ymd === tomorrow ? `מחר, ${label}` : `ב${label}`;
}
