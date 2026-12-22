/**
 * The spoken answer's text made sayable before text-to-speech (the written answer keeps its
 * own): emojis out; shekels, percents, ad metrics, dates and hours as Hebrew words, in the
 * gender each takes (the hebrew-voiceover skill). The voice engine reads "₪", "ש"ח", "CPL",
 * "20.12" or "14:30" badly or not at all.
 */
import { countedNoun, numberWords } from "./numbers.ts";

/** Ad metrics as the team says them; ה-CPL becomes העלות לליד. */
const METRICS: Record<string, string> = {
  CPL: "עלות לליד",
  CPC: "עלות לקליק",
  CPM: "עלות לאלף חשיפות",
  CPA: "עלות להמרה",
  CTR: "אחוז הקלקה",
  ROAS: "החזר על הוצאות הפרסום",
  ROI: "החזר על ההשקעה",
};

const MONTHS = [
  "בינואר",
  "בפברואר",
  "במרץ",
  "באפריל",
  "במאי",
  "ביוני",
  "ביולי",
  "באוגוסט",
  "בספטמבר",
  "באוקטובר",
  "בנובמבר",
  "בדצמבר",
];

const NUMBER = String.raw`\d[\d,]*(?:\.\d+)?`;
const SHEKEL_MARK = String.raw`(?:₪|ש["״]ח)`;

/** The text with every rule below applied, in order. */
export function normalizeSpoken(text: string): string {
  return [
    dropEmojis,
    sayShekels,
    sayPercents,
    sayMetrics,
    sayDates,
    sayHours,
  ].reduce((out, rule) => rule(out), text);
}

/** Emojis, their joiners and variation selectors out; spaces they leave squeezed. */
export function dropEmojis(text: string): string {
  return text
    .replace(
      /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|[\u{1F3FB}-\u{1F3FF}]|\u200D|\uFE0F|\u20E3/gu,
      "",
    )
    .replace(/[ \t]{2,}/g, " ");
}

/** "14 ₪", "₪14" and "14 ש"ח" as "ארבעה עשר שקלים"; one shekel is "שקל אחד". */
export function sayShekels(text: string): string {
  return text
    .replace(new RegExp(`(${NUMBER})\\s*${SHEKEL_MARK}`, "g"), (_, n) =>
      countedNoun(n, "שקל", "שקלים"),
    )
    .replace(new RegExp(`₪\\s*(${NUMBER})`, "g"), (_, n) =>
      countedNoun(n, "שקל", "שקלים"),
    )
    .replace(new RegExp(SHEKEL_MARK, "g"), "שקלים");
}

/** "15%" as "חמישה עשר אחוזים". */
export function sayPercents(text: string): string {
  return text.replace(new RegExp(`(${NUMBER})\\s*%`, "g"), (_, n: string) =>
    countedNoun(n, "אחוז", "אחוזים"),
  );
}

/** CPL, ה-CPL and וה-CPL as words; an English letter next to it means another word. */
export function sayMetrics(text: string): string {
  const names = Object.keys(METRICS).join("|");
  return text.replace(
    new RegExp(`(?<![A-Za-z])([והבכלמש]{0,2})-?(${names})(?![A-Za-z])`, "g"),
    (_, prefix: string, metric: string) => `${prefix}${METRICS[metric]}`,
  );
}

/**
 * "20.12" and "20.12.2026" as "עשרים בדצמבר" (with the year after). Only a two-digit month or a
 * written year makes a date, so 2.5 stays a number, as does an amount or a percent.
 */
export function sayDates(text: string): string {
  return text.replace(
    /(?<![\d.,])(\d{1,2})\.(\d{2})(?:\.(\d{2}|\d{4}))?(?![\d.,]|\s*(?:שקל|אחוז))/g,
    (whole, d: string, m: string, y?: string) => {
      const day = Number(d);
      const month = Number(m);
      if (day < 1 || day > 31 || month < 1 || month > 12) {
        return whole;
      }
      const date = `${numberWords(day, "m")} ${MONTHS[month - 1]}`;
      const year = y && Number(y.length === 2 ? `20${y}` : y);
      return year ? `${date} ${numberWords(year, "f")}` : date;
    },
  );
}

/** "14:30" as "ארבע עשרה וחצי", "8:15" as "שמונה ורבע", "9:05" as "תשע וחמש". */
export function sayHours(text: string): string {
  return text.replace(
    /(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g,
    (_, h: string, m: string) => {
      const hour = numberWords(Number(h), "f");
      const minutes = Number(m);
      if (minutes === 0) {
        return hour;
      }
      const said =
        minutes === 30
          ? "חצי"
          : minutes === 15
            ? "רבע"
            : numberWords(minutes, "f");
      return `${hour} ו${said}`;
    },
  );
}
