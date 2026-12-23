/** Clock hours as people say them in Hebrew: twelve-hour, with the part of the day. */
import { numberWords } from "./numbers.ts";

const CLOCK = String.raw`(?:[01]?\d|2[0-3]):[0-5]\d`;
/** The part of the day is already in the text, or the figure is a length and not an hour. */
const SAID_AFTER =
  /^\s*(?:ב?בוקר|ב?צהריים|אחר הצהריים|אחרי הצהריים|לפנות|לפני הצהריים|אחה["״]צ|ב?ערב|ב?לילה|הבוקר|הערב|הלילה|שעות|דקות|שניות)/;
const SAID_BEFORE =
  /(?:בבוקר|הבוקר|בצהריים|הצהריים|בערב|הערב|בלילה|הלילה)[^.!?\n]{0,12}$/;

/**
 * "14:30" as "שתיים וחצי בצהריים", "20:00" as "שמונה בערב", "14:45" as "רבע לשלוש בצהריים" and
 * "14:00-15:30" with "עד" between. An hour up to 11:59 without a leading zero may mean either half
 * of the day ("ב-3:30"), so no part of the day is added there.
 */
export function sayHours(text: string): string {
  return text
    .replace(
      new RegExp(
        `(?<![\\d:])(${CLOCK})\\s*[-–]\\s*(?=${CLOCK}(?![\\d:]))`,
        "g",
      ),
      "$1 עד ",
    )
    .replace(
      new RegExp(`(?<![\\d:])${CLOCK}(?![\\d:])`, "g"),
      (clock, at: number, whole: string) => {
        const part = partOfDay(clock);
        const known =
          SAID_AFTER.test(whole.slice(at + clock.length)) ||
          SAID_BEFORE.test(whole.slice(0, at));
        return part && !known
          ? `${clockWords(clock)} ${part}`
          : clockWords(clock);
      },
    );
}

/** The hour on a twelve-hour clock with its minutes. */
function clockWords(clock: string): string {
  const [hours, minutes] = clock.split(":").map(Number);
  const hour = numberWords(hours % 12 || 12, "f");
  switch (minutes) {
    case 0:
      return hour;
    case 1:
      return `${hour} ודקה`;
    case 15:
      return `${hour} ורבע`;
    case 30:
      return `${hour} וחצי`;
    case 45:
      return `רבע ל${numberWords((hours + 1) % 12 || 12, "f")}`;
    default:
      return `${hour} ו${numberWords(minutes, "f")}`;
  }
}

/** The part of the day the 24-hour writing settles, or null when it does not. */
function partOfDay(clock: string): string | null {
  const hour = Number(clock.split(":")[0]);
  if (clock.length === 4 || hour === 10 || hour === 11) {
    return null;
  }
  if (hour < 4 || hour >= 22) {
    return "בלילה";
  }
  if (hour < 6) {
    return "לפנות בוקר";
  }
  if (hour < 12) {
    return "בבוקר";
  }
  if (hour < 15) {
    return "בצהריים";
  }
  return hour < 18 ? "אחר הצהריים" : "בערב";
}
