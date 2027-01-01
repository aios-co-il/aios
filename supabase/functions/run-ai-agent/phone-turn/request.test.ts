import { assertEquals } from "jsr:@std/assert@1";
import { maybeForPhone, type PhoneRequest, phoneRequestOf } from "./request.ts";

const tool = {
  name: "set_reminder" as const,
  description: "תזכורת",
  parameters: { type: "object" },
};
const phone: PhoneRequest = { tools: [tool], steps: [], followUp: false };

Deno.test("only the live call's own tools are taken from the app", () => {
  const read = phoneRequestOf({
    phone: { tools: [tool, { ...tool, name: "delete_everything" }] },
  });
  assertEquals(
    read?.tools.map(({ name }) => name),
    ["set_reminder"],
  );
  assertEquals(phoneRequestOf({ phone: { tools: [] } }), null);
});

Deno.test(
  "a request from the web, an older app or a broken one has no phone",
  () => {
    assertEquals(phoneRequestOf({}), null);
    assertEquals(phoneRequestOf(undefined), null);
    assertEquals(phoneRequestOf({ phone: { tools: "all" } }), null);
  },
);

Deno.test("a step that was done is kept, however long its text", () => {
  const long = { name: "set_reminder", arguments: "א".repeat(5_000) };
  const read = phoneRequestOf({
    phone: { tools: [tool], steps: [{ ...long, output: "נקבעה" }] },
  });
  assertEquals(read?.steps[0].output, "נקבעה");
  assertEquals(read?.steps[0].arguments.length, 2_000);
});

Deno.test("phone requests are noticed, other messages go straight on", () => {
  for (const message of [
    "מה הטלפון של דנה?",
    "מה מספר הטלפון של יוסי כהן",
    "יש לך את הנייד שלו?",
    "תני לי את המספר של המוסך",
    "איך מתקשרים לרופא?",
    "טלפני לדנה",
    "של מי המספר הזה?",
    "מי זה 0501234567",
    "תעירי אותי בשבע",
    "אל תתני לי לשכוח את הפגישה",
    "איך מגיעים לדיזנגוף 50?",
    "קחי אותי הביתה",
    "What is Dana's number?",
    "Phone number for the garage",
    "תזכירי לי בעוד דקה לשתות מים",
    "אני רוצה התראה מצלצלת בשמונה",
    "תפתחי את ספוטיפיי",
    "פתחי Waze",
    "תשלחי לדנה את ההקלטה האחרונה",
    "תשלחי לדנה את התמלול של השיחה",
    "שימי שיר של אריק",
    "Cancel my reminder",
    "Pause the music",
    "הזכירי לי בשמונה לקחת כביסה",
    "התקשרי לאמא",
    "הנמיכי את המוזיקה",
    "הגבירי קצת",
    "נווטי להרצל 5 תל אביב",
    "קחי אותי הביתה בווייז",
    "תדליקי GPS",
    "תדליקי את המיקום",
    "Google Maps to Haifa",
    "תסדרי את אנשי הקשר",
    "יש לי המון תמונות כפולות",
    "תשלחי לי את הקובץ חוזה מהטלפון",
    "איפה ה-PDF שהורדתי",
    "תדפיסי את התמונה הזאת",
  ]) {
    assertEquals(maybeForPhone(message, phone), true, message);
  }
  for (const message of [
    "מה מצב הקמפיינים?",
    "איפה המפתח של OpenAI?",
    "כמה עולה השירות",
    "הטלפון שלי לא נטען",
    "מה מספר הלידים החודש?",
    "תקחי את הדוח של אתמול",
    "כן",
  ]) {
    assertEquals(maybeForPhone(message, phone), false, message);
  }
});

Deno.test("a yes continues the phone's own answer", () => {
  assertEquals(maybeForPhone("כן", { ...phone, followUp: true }), true);
});
