/**
 * Whole numbers as said in Hebrew, masculine (שקלים, אחוזים, a date's day) or feminine (hours,
 * minutes, years, digits after a point), as the hebrew-voiceover skill asks before ElevenLabs.
 */

export type Gender = "m" | "f";

const UNITS: Record<Gender, Array<string>> = {
  m: [
    "",
    "אחד",
    "שניים",
    "שלושה",
    "ארבעה",
    "חמישה",
    "שישה",
    "שבעה",
    "שמונה",
    "תשעה",
  ],
  f: ["", "אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע"],
};
const TEENS: Record<Gender, Array<string>> = {
  m: [
    "עשרה",
    "אחד עשר",
    "שנים עשר",
    "שלושה עשר",
    "ארבעה עשר",
    "חמישה עשר",
    "שישה עשר",
    "שבעה עשר",
    "שמונה עשר",
    "תשעה עשר",
  ],
  f: [
    "עשר",
    "אחת עשרה",
    "שתים עשרה",
    "שלוש עשרה",
    "ארבע עשרה",
    "חמש עשרה",
    "שש עשרה",
    "שבע עשרה",
    "שמונה עשרה",
    "תשע עשרה",
  ],
};
const TENS = [
  "",
  "",
  "עשרים",
  "שלושים",
  "ארבעים",
  "חמישים",
  "שישים",
  "שבעים",
  "שמונים",
  "תשעים",
];
const HUNDREDS = [
  "",
  "מאה",
  "מאתיים",
  "שלוש מאות",
  "ארבע מאות",
  "חמש מאות",
  "שש מאות",
  "שבע מאות",
  "שמונה מאות",
  "תשע מאות",
];
/** 1,000 to 10,000 have their own words; from 11,000 the count is said before "אלף". */
const THOUSANDS = [
  "",
  "אלף",
  "אלפיים",
  "שלושת אלפים",
  "ארבעת אלפים",
  "חמשת אלפים",
  "ששת אלפים",
  "שבעת אלפים",
  "שמונת אלפים",
  "תשעת אלפים",
  "עשרת אלפים",
];

/** The number in words; "ו" joins the last part (אלף מאתיים וחמישים). Past a billion, digits. */
export function numberWords(n: number, gender: Gender): string {
  if (!Number.isSafeInteger(n) || n < 0 || n >= 1e9) {
    return String(n);
  }
  if (n === 0) {
    return "אפס";
  }
  const parts: Array<string> = [];
  const millions = Math.floor(n / 1e6);
  const thousands = Math.floor((n % 1e6) / 1000);
  if (millions) {
    parts.push(millions === 1 ? "מיליון" : `${countWords(millions)} מיליון`);
  }
  if (thousands) {
    parts.push(
      thousands <= 10 ? THOUSANDS[thousands] : `${countWords(thousands)} אלף`,
    );
  }
  parts.push(...belowThousand(n % 1000, gender));
  const last = parts.length - 1;
  return parts
    .map((part, i) => (i === last && last > 0 ? `ו${part}` : part))
    .join(" ");
}

/** A count before אלף or מיליון: masculine, with שני for two. */
function countWords(n: number): string {
  return n === 2 ? "שני" : numberWords(n, "m");
}

/** 1 to 999 as its parts: hundreds, tens, units (a teen is one part). */
function belowThousand(n: number, gender: Gender): Array<string> {
  const parts = [HUNDREDS[Math.floor(n / 100)]];
  const rest = n % 100;
  if (rest >= 10 && rest < 20) {
    parts.push(TEENS[gender][rest - 10]);
  } else {
    parts.push(TENS[Math.floor(rest / 10)], UNITS[gender][rest % 10]);
  }
  return parts.filter(Boolean);
}

/** A written amount ("1,250", "12.5") in words: ".5" is "וחצי", other decimals "נקודה" and digits. */
export function amountWords(written: string, gender: Gender): string {
  const [whole, fraction] = written.replace(/,/g, "").split(".");
  const words = numberWords(Number(whole), gender);
  if (!fraction || /^0+$/.test(fraction)) {
    return words;
  }
  if (fraction === "5") {
    return `${words} וחצי`;
  }
  return `${words} נקודה ${numberWords(Number(fraction), "f")}`;
}

/** "N <noun>" with a masculine noun: "שקל אחד", "שני שקלים", "ארבעה עשר שקלים". */
export function countedNoun(
  written: string,
  one: string,
  many: string,
): string {
  const plain = written.replace(/,/g, "");
  if (plain === "1") {
    return `${one} אחד`;
  }
  return plain === "2" ? `שני ${many}` : `${amountWords(written, "m")} ${many}`;
}
