import { assertEquals } from "jsr:@std/assert@1";
import { validateFlowTriggerConfig } from "./validate-flow-trigger.ts";

const CONFIG = {
  keyword: "דוד, ישראלי",
  keyword_match: "addressed",
  mention_phones: "0501112222",
  source_filter: "all_groups",
};

function result(message_text: string, sender_phone = "972529998888") {
  return validateFlowTriggerConfig(CONFIG, {
    group_id: "g1",
    message_text,
    sender_phone,
  });
}

const ADDRESSED = [
  "@972501112222 תוביל את ההקמה",
  "היי @972501112222 , מה שלומך?",
  "דוד, אתה מדבר על סגנון?",
  "דוד בבקשה תכתוב לי",
  "דוד/דנה בוקר טוב\nאבקש לשלוח חשבוניות",
  "דנה ודוד ברוכים הבאים",
  "בוקר טוב דוד \nיש כבר קמפיין?",
  "היי דוד! ברוך הבא",
  "🎤 די, דוד, נו",
  "בסדר גמור, דוד",
  "זורמים איתך דוד",
  "יפה מאוד, אבל דוד אפשר לשנות את הפונט?",
  "מה שלומך דוד?",
  "דודדדד לא הגיעו לידים",
  "טוב… 😌 דוד הסברת לי את זה בפעם הקודמת",
  "דוד יש קמפיין ללידים?",
  "חברים, צריך להתקדם. דוד, תבדוק בבקשה",
  "דנה/דוד יכולים לשלוח לי את רשימת הלידים?",
  "דנה ודוד יכולים לשלוח לי, בבקשה?",
];

const NOT_ADDRESSED = [
  "לכל שאלה דנה/דוד יכולים לעזור לכם",
  "דנה ודוד יכולים לעזור לכם. מתאים?",
  "דנה ודוד יכולים לעזור לכם, מתאים?",
  "מישהו יודע אם דוד יכול לשלוח לי את הלידים?",
  "מישהו יודע אם דנה ודוד יכולים לשלוח לי את הלידים?",
  "הקורס נפתח מחר באשדוד!\n📍 רחוב הדקל 1, אשדוד",
  "ליד חדש - פופאפ - fb\nדוד\n0521234567",
  "דוד\n052-1234567",
  "קמפיין: גברים\nשם: דוד כהן\nטלפון: +972521234567",
  "שם משפחה: בן דוד\nטלפון: 0521234567",
  "@972529997777 ערב נעים, מעבירים לאישורך",
  "אני בחופשה עד 4.01, דוד כאן לכל דבר",
  "אני בחופשה ודוד כאן לכל דבר",
  "דוד נמצא בבקרה על הקמפיינים",
  "אפשר לדבר עם דוד. 🙏",
  "בהמשך למה שרשם דוד, החזרנו את המודעה",
  "ביקשתי מדוד לאשר",
  "יוסי - דוד ידבר איתך",
  "תודה רבה,\nדוד",
  "דוד יתקשר מחר",
  "היי שרה, דוד יש לו עדכון",
  "הליד הזה דוד, מעוניין בקורס",
];

Deno.test("an addressed trigger accepts a tag or a call by name", () => {
  for (const text of ADDRESSED) {
    assertEquals(result(text), { matches: true }, text);
  }
});

Deno.test("an addressed trigger refuses a mere appearance of the name", () => {
  for (const text of NOT_ADDRESSED) {
    assertEquals(
      result(text),
      { matches: false, reason: "not_addressed" },
      text,
    );
  }
});

Deno.test("the person's own message is not a call to them", () => {
  assertEquals(result("היי דוד", "972501112222"), {
    matches: false,
    reason: "addressed_own_message",
  });
});

Deno.test("without keyword_match a keyword still matches inside a word", () => {
  assertEquals(
    validateFlowTriggerConfig(
      { keyword: "דוד" },
      { group_id: "g1", message_text: "נפתח באשדוד" },
    ),
    { matches: true },
  );
});

Deno.test("a name of two words is called as one name", () => {
  const config = { ...CONFIG, keyword: "דוד כהן" };
  function match(message_text: string): boolean {
    return validateFlowTriggerConfig(config, { group_id: "g1", message_text })
      .matches;
  }
  assertEquals(match("היי דוד כהן, מה שלומך?"), true);
  assertEquals(match("היי דוד, מה שלומך?"), false);
  assertEquals(match("אפשר לדבר עם דוד כהן."), false);
  assertEquals(match("דנה ודוד כהן ברוכים הבאים"), true);
});

Deno.test("overlapping names match in any order", () => {
  for (const keyword of ["דוד כהן, דוד כהן לוי", "דוד כהן לוי, דוד כהן"]) {
    const match = validateFlowTriggerConfig(
      { ...CONFIG, keyword },
      { group_id: "g1", message_text: "מה שלומך דוד כהן לוי?" },
    );
    assertEquals(match, { matches: true });
  }
});

Deno.test("an own message that carries only `phone` is not a call", () => {
  const match = validateFlowTriggerConfig(CONFIG, {
    group_id: "g1",
    message_text: "היי דוד",
    phone: CONFIG.mention_phones,
  });
  assertEquals(match, { matches: false, reason: "addressed_own_message" });
});
