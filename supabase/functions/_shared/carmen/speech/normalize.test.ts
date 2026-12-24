import { assertEquals } from "jsr:@std/assert@1";
import { normalizeSpoken } from "./normalize.ts";
import { numberWords } from "./numbers.ts";
import { sayTerms } from "./pronounce.ts";

const cases: Array<[string, string]> = [
  ["עלה 8 ₪", "עלה שמונה שקלים"],
  ["רק ₪14 לליד", "רק ארבעה עשר שקלים לליד"],
  ['תקציב 1,250 ש"ח', "תקציב אלף מאתיים וחמישים שקלים"],
  ["1 ש״ח", "שקל אחד"],
  ["2 ₪", "שני שקלים"],
  ["12.5 ₪", "שנים עשר וחצי שקלים"],
  ["עלייה של 15%", "עלייה של חמישה עשר אחוזים"],
  ["ה-CPL ירד", "העלות לליד ירד"],
  ["וה-ROAS עלה", "וההחזר על הוצאות הפרסום עלה"],
  ["CPLX נשאר", "CPLX נשאר"],
  ["ב-20.12", "בעשרים בדצמבר"],
  ["עד 1.03.2027", "עד אחד במרץ אלפיים עשרים ושבע"],
  ["2.5 נשאר מספר", "2.5 נשאר מספר"],
  ["40.13 לא תאריך", "40.13 לא תאריך"],
  ["פגישה ב-14:30", "פגישה בשתיים וחצי בצהריים"],
  ["8:15 או 9:05 או 10:00", "שמונה ורבע או תשע וחמש או עשר"],
  // Hours: the part of the day only where the writing settles it, and only once.
  ["20:00 וגם 08:15", "שמונה בערב וגם שמונה ורבע בבוקר"],
  ["ב-14:45", "ברבע לשלוש בצהריים"],
  ["00:30 או 12:00", "שתים עשרה וחצי בלילה או שתים עשרה בצהריים"],
  ["הערב ב-20:00", "הערב בשמונה"],
  ["20:00 בערב", "שמונה בערב"],
  ["בין 14:00-15:30", "בין שתיים בצהריים עד שלוש וחצי אחר הצהריים"],
  ["סרטון של 14:30 דקות", "סרטון של שתיים וחצי דקות"],
  // Counts: the noun's gender, the dual, halves and ranges.
  ["3 משימות ו-3 ימים", "שלוש משימות ושלושה ימים"],
  ["2 ימים, 2 שבועות, 2 שעות", "יומיים, שבועיים, שעתיים"],
  ["2 פגישות ו-2 לקוחות", "שתי פגישות ושני לקוחות"],
  ["1 הודעה ו-1 דוח", "הודעה אחת ודוח אחד"],
  ["14 יום", "ארבעה עשר יום"],
  ["1.5 שעות או 2.5 שעות או 0.5 שעה", "שעה וחצי או שעתיים וחצי או חצי שעה"],
  ["תוך 3-4 ימים", "תוך שלושה עד ארבעה ימים"],
  ["1,250 לידים", "אלף מאתיים וחמישים לידים"],
  ["3 עגבניות", "3 עגבניות"],
  ["GPT-5 שעות", "GPT-5 שעות"],
  ["ימים ב-ה", "ימים ב-ה"],
  ["Up 15% at 14:30", "Up 15% at 14:30"],
  ["סיימנו 🎉✅ יופי 👍🏽", "סיימנו יופי "],
];

Deno.test(
  "normalizeSpoken says amounts, percents, metrics, dates and hours",
  () => {
    for (const [written, said] of cases) {
      assertEquals(normalizeSpoken(written), said, written);
    }
  },
);

Deno.test("numberWords in both genders", () => {
  assertEquals(numberWords(14, "m"), "ארבעה עשר");
  assertEquals(numberWords(14, "f"), "ארבע עשרה");
  assertEquals(numberWords(125, "m"), "מאה עשרים וחמישה");
  assertEquals(numberWords(120, "m"), "מאה ועשרים");
  assertEquals(numberWords(2500, "m"), "אלפיים וחמש מאות");
  assertEquals(numberWords(12000, "m"), "שנים עשר אלף");
  assertEquals(numberWords(2_000_000, "m"), "שני מיליון");
});

Deno.test(
  "sayTerms: org entries win, prefixes kept, notes in brackets dropped",
  () => {
    assertEquals(sayTerms("עוד ליד וגם לידים", []), "עוד לִיד וגם לִידִים");
    assertEquals(sayTerms("עלות לליד", []), "עלות ללִיד");
    assertEquals(sayTerms("וה-meta שלנו", []), "והמֶטָה שלנו");
    assertEquals(
      sayTerms("כרמן", [{ term: "כרמן", spoken: "קַרְמֶן" }]),
      "קַרְמֶן",
    );
    assertEquals(sayTerms("מלידה", []), "מלידה");
    assertEquals(sayTerms("google   ads", []), "גוּגֶל אַדְס");
  },
);
