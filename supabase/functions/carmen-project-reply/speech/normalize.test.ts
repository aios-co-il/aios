import { assertEquals } from "jsr:@std/assert@1";
import { normalizeSpoken } from "./normalize.ts";
import { numberWords } from "./numbers.ts";
import { sayTerms } from "./pronounce.ts";
import { mergeVocalized, withNikud } from "./nikud.ts";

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
  ["ב-20.12", "ב-עשרים בדצמבר"],
  ["עד 1.03.2027", "עד אחד במרץ אלפיים עשרים ושבע"],
  ["2.5 נשאר מספר", "2.5 נשאר מספר"],
  ["40.13 לא תאריך", "40.13 לא תאריך"],
  ["פגישה ב-14:30", "פגישה ב-ארבע עשרה וחצי"],
  ["8:15 או 9:05 או 10:00", "שמונה ורבע או תשע וחמש או עשר"],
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

Deno.test("mergeVocalized keeps pointed words and refuses other words", () => {
  assertEquals(mergeVocalized("שלום לִיד", "שָׁלוֹם לִיד"), "שָׁלוֹם לִיד");
  assertEquals(mergeVocalized("בת", "בַּיִת"), "בת");
  assertEquals(mergeVocalized("שני מילים", "שְׁנֵי"), null);
});

Deno.test("withNikud falls back to the text when Nakdan fails", async () => {
  const signal = new AbortController().signal;
  const failing = () => Promise.resolve(new Response("no", { status: 503 }));
  assertEquals(await withNikud("שלום", signal, failing), "שלום");
  const answer = [{ word: "שלום", options: ["שָׁל|וֹם"] }];
  const ok = () => Promise.resolve(Response.json(answer));
  assertEquals(await withNikud("שלום", signal, ok), "שָׁלוֹם");
});
