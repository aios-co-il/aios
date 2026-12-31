import { assert } from "jsr:@std/assert@1";
import { answersText } from "./card-text.ts";
import { parseQuestionSet } from "./config.ts";
import { withContactQuestions } from "./contact.ts";

const SET = parseQuestionSet({
  intro: "היי",
  tone: "רך",
  questions: [
    { key: "pain", section: "בריף", text: "מה הכאב?", hint: "h" },
    { key: "budget", section: "עסק", text: "מה התקציב?", hint: "h" },
  ],
}) as NonNullable<ReturnType<typeof parseQuestionSet>>;

Deno.test("card text lists every question with its answer", () => {
  const text = answersText(SET, { pain: "אין לידים" });
  assert(text.includes("## בריף"));
  assert(text.includes("מה הכאב?\nאין לידים"));
  assert(text.includes("מה התקציב?\n(לא נענתה)"));
});

Deno.test("card text keeps answers to questions the set no longer has", () => {
  const text = answersText(SET, { pain: "אין לידים", offering: "ייעוץ" });
  assert(text.includes("## תשובות לשאלות קודמות\noffering: ייעוץ"));
});

Deno.test(
  "the brief keeps what he told Lilo even when the bot skipped that question",
  () => {
    const text = answersText(
      SET,
      { budget: "5000" },
      { business: "מאפייה", name: "דוד" },
    );
    assert(text.includes("## מה שסיפר לפני השיחה"));
    assert(text.includes("שם: דוד"));
    assert(text.includes("העסק: מאפייה"));
    assert(text.includes("מה הכאב?\n(לא נענתה)"));
    assert(!answersText(SET, {}).includes("מה שסיפר"));
  },
);

Deno.test(
  "a chat from the general link shows his details once, says the phone is unchecked, and lists his links",
  () => {
    const set = withContactQuestions(SET);
    const answers = {
      contact_name: "דנה",
      contact_business: "סטודיו",
      contact_phone: "0501234567",
      pain: "אין לידים",
    };
    const text = answersText(set, answers, { name: "דנה" }, [
      { name: "אינסטגרם", url: "https://instagram.com/demo" },
    ]);
    assert(text.includes("הטלפון לא אומת"));
    assert(text.includes("מה מספר הטלפון שלך?\n0501234567"));
    assert(!text.includes("contact_phone"));
    assert(!text.includes("מה שסיפר לפני השיחה"));
    assert(
      text.endsWith("## קישורים ששלח\nאינסטגרם: https://instagram.com/demo"),
    );
  },
);
