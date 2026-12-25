import { assertEquals } from "jsr:@std/assert@1";
import { isSafeCorrection } from "./safe-correction.ts";

Deno.test("isSafeCorrection keeps fixes of names and words", () => {
  const fixes = [
    ["וילה סול", "וילאסון"],
    ["היי קרמן", "היי כרמן"],
    [
      "תבדקי בבקשה את הקמפיין של דיטייליט ותעדכני אותי",
      "תבדקי בבקשה את הקמפיין של Detailit ותעדכני אותי",
    ],
    [
      "please check the campaign for the tale it today",
      "please check the campaign for Detailit today",
    ],
    ["תעלי את התקציב ל-500 שקל", "תעלי את התקציב ל-500 שקל."],
  ];
  for (const [heard, corrected] of fixes) {
    assertEquals(isSafeCorrection(heard, corrected), true, corrected);
  }
});

Deno.test("isSafeCorrection drops what the person did not say", async (t) => {
  const drops: Array<[string, string, string]> = [
    ["nothing", "שלום לכולם", ""],
    ["a changed amount", "תעלי ל-500 שקל", "תעלי ל-5000 שקל"],
    ["a changed spoken amount", "תעלי לחמש מאות", "תעלי לשש מאות"],
    [
      "swapped numbers",
      "מ-10:00 עד 11:00 ביומן שלי",
      "מ-11:00 עד 10:00 ביומן שלי",
    ],
    [
      "an answer instead of the question",
      "מה מצב הקמפיינים של הלקוחות שלנו היום",
      "אין לי גישה לנתונים, אפשר לבדוק בדוח",
    ],
    ["a list of names", "תכתוב לי את כל השמות", "אבי כהן, דנה לוי, יוסי"],
    [
      "a translation",
      "please send the report to the client tomorrow",
      "תשלחי בבקשה את הדוח ללקוח מחר",
    ],
    [
      "a summary",
      "אז תקשיבי אני רוצה שתבדקי את הקמפיין ואחר כך תכתבי ללקוח שהכול בסדר ושנדבר מחר בבוקר על ההמשך",
      "לבדוק קמפיין ולעדכן לקוח",
    ],
  ];
  for (const [what, heard, corrected] of drops) {
    await t.step(what, () =>
      assertEquals(isSafeCorrection(heard, corrected), false),
    );
  }
});
