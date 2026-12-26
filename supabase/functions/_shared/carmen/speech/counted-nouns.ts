/**
 * Counted things in the gender each takes: "3 משימות" is "שלוש משימות", "3 ימים" is "שלושה ימים"
 * and "2 ימים" is "יומיים". Only nouns listed here; a number before any other word stays digits,
 * because a wrong gender sounds worse than the engine's own reading.
 */
import { amountWords, type Gender } from "./numbers.ts";

type Noun = { one: string; many: string; gender: Gender; two?: string };

/** The maker of nouns of one gender. */
function noun(gender: Gender) {
  return (one: string, many: string, two?: string): Noun => ({
    one,
    many,
    gender,
    two,
  });
}
const m = noun("m");
const f = noun("f");

const NOUNS: Array<Noun> = [
  m("יום", "ימים", "יומיים"),
  m("שבוע", "שבועות", "שבועיים"),
  m("חודש", "חודשים", "חודשיים"),
  m("שקל", "שקלים"),
  m("דולר", "דולרים"),
  m("אחוז", "אחוזים"),
  m("ליד", "לידים"),
  m("לקוח", "לקוחות"),
  m("קמפיין", "קמפיינים"),
  m("פוסט", "פוסטים"),
  m("סרטון", "סרטונים"),
  m("מייל", "מיילים"),
  m("דוח", "דוחות"),
  m("קובץ", "קבצים"),
  m("מסמך", "מסמכים"),
  m("קליק", "קליקים"),
  m("אירוע", "אירועים"),
  m("עדכון", "עדכונים"),
  f("שעה", "שעות", "שעתיים"),
  f("שנה", "שנים", "שנתיים"),
  f("פעם", "פעמים", "פעמיים"),
  f("דקה", "דקות"),
  f("שנייה", "שניות"),
  f("משימה", "משימות"),
  f("פגישה", "פגישות"),
  f("הודעה", "הודעות"),
  f("שיחה", "שיחות"),
  f("מודעה", "מודעות"),
  f("קבוצה", "קבוצות"),
  f("תמונה", "תמונות"),
  f("הקלטה", "הקלטות"),
  f("שאלה", "שאלות"),
  f("תשובה", "תשובות"),
  f("תגובה", "תגובות"),
  f("המרה", "המרות"),
  f("חשיפה", "חשיפות"),
  f("חשבונית", "חשבוניות"),
];

const BY_WORD = new Map(
  NOUNS.flatMap((n) => [
    [n.one, n],
    [n.many, n],
  ]),
);
const NUMBER = String.raw`\d[\d,]*(?:\.\d+)?`;
const COUNTED = new RegExp(
  // Not the tail of a longer figure (20.12, 14:30, 1/3) or of a name (GPT-5).
  String.raw`(?<![\d.,:/A-Za-z]|[\dA-Za-z][-–])(?:(\d+)\s*[-–]\s*)?(${NUMBER})\s+` +
    String.raw`(${[...BY_WORD.keys()].join("|")})(?![\p{L}\p{M}"״'])`,
  "gu",
);

/** Every listed noun with its number in words; "3-4 ימים" is "שלושה עד ארבעה ימים". */
export function sayCounts(text: string): string {
  return text.replace(
    COUNTED,
    (whole, from: string | undefined, amount: string, word: string) => {
      const counted = BY_WORD.get(word);
      if (!counted) {
        return whole;
      }
      return from
        ? `${amountWords(from, counted.gender)} עד ${amountWords(amount, counted.gender)} ${word}`
        : countWords(amount, word, counted);
    },
  );
}

/** One amount with its noun, as written after a larger number ("14 יום", "20 לידים"). */
function countWords(amount: string, word: string, counted: Noun): string {
  const { one, many, gender, two } = counted;
  const [whole, fraction] = amount.replace(/,/g, "").split(".");
  const half = fraction === "5" ? " וחצי" : "";
  if (!fraction || half) {
    if (whole === "0" && half) {
      return `חצי ${one}`;
    }
    if (whole === "1") {
      return half
        ? `${one}${half}`
        : `${one} ${gender === "m" ? "אחד" : "אחת"}`;
    }
    if (whole === "2" && two) {
      return `${two}${half}`;
    }
    if (whole === "2" && !half) {
      return `${gender === "m" ? "שני" : "שתי"} ${many}`;
    }
  }
  return `${amountWords(amount, gender)} ${word}`;
}
