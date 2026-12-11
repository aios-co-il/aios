import { assertEquals } from "jsr:@std/assert@1";
import { isShortAck, messageRequestsEnd } from "./session-end.ts";

Deno.test("a closer on its own ends the session", () => {
  for (const msg of [
    "סיימנו כרמן",
    "סיימנו",
    "תודה סיימנו",
    "די תודה",
    "ביי כרמן",
    "זהו",
    "זהו, תודה רבה",
    "Stop",
  ]) {
    assertEquals(messageRequestsEnd(msg, "סיימנו כרמן"), true, msg);
  }
});

Deno.test("a sentence that mentions a closer is a request, not an end", () => {
  for (const msg of [
    "אל תגידי סיימנו כרמן. תגידי פשוט זהו",
    "זה די טוב, תבדקי שוב",
    "זהו בדיוק מה שרציתי, תשלחי ללקוח",
    "כשסיימנו את הקמפיין מה היה ה-CPL?",
  ]) {
    assertEquals(messageRequestsEnd(msg, "סיימנו כרמן"), false, msg);
  }
});

Deno.test("a custom end keyword ends the session", () => {
  assertEquals(messageRequestsEnd("יאללה מיני", "יאללה מיני"), true);
  assertEquals(messageRequestsEnd("יאללה מיני תבדקי", "יאללה מיני"), false);
});

Deno.test("a plain thank-you keeps the session open", () => {
  assertEquals(messageRequestsEnd("תודה כרמן", "סיימנו כרמן"), false);
  assertEquals(isShortAck("תודה כרמן"), true);
});
