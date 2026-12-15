import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { DEFAULT_ASSISTANT_NAME } from "../assistant-name.ts";
import {
  CARMEN_NAME_VARIANT_RE,
  messageHasTrigger,
  resolveTriggerKeywords,
} from "./trigger-keywords.ts";

describe("WA trigger keywords for Lilo and Carmen", () => {
  it("matches לילו, כרמן, קרמן, כארמן, קארמן", () => {
    for (const msg of [
      "לילו, תבדקי את הדוח",
      "היי לילו מה המצב?",
      "🎤 לילו מה נשמע",
      "כרמן, תבדקי את הדוח",
      "קרמן תעני בבקשה",
      "קארמן מה מצב הקמפיין?",
      "כארמן תבדקי",
    ]) {
      assertEquals(CARMEN_NAME_VARIANT_RE.test(msg), true);
      assertEquals(messageHasTrigger(msg, []), true);
    }
  });

  it("does not match partial Hebrew words containing לילו", () => {
    for (const msg of [
      "לילות ארוכים בעבודה",
      "עלילות הקמפיין החדש",
      "גלילות תל אביב",
    ]) {
      assertEquals(CARMEN_NAME_VARIANT_RE.test(msg), false);
      assertEquals(messageHasTrigger(msg, []), false);
    }
  });

  it("defaults resolveTriggerKeywords to DEFAULT_ASSISTANT_NAME", () => {
    assertEquals(resolveTriggerKeywords({}), [DEFAULT_ASSISTANT_NAME]);
  });
});
