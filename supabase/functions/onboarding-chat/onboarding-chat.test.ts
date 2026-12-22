import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import { isToken, newToken, sha256Hex } from "../_shared/onboarding/token.ts";
import { openQuestionKeys, parseQuestionSet } from "./config.ts";
import { answersText } from "./finish.ts";
import { parseAnswer } from "./llm.ts";
import { onboardingPrompt } from "./prompt.ts";

const SET = parseQuestionSet({
  intro: "היי",
  tone: "רך",
  questions: [
    { key: "pain", section: "בריף", text: "מה הכאב?", hint: "h" },
    { key: "budget", section: "עסק", text: "מה התקציב?", hint: "h" },
  ],
}) as NonNullable<ReturnType<typeof parseQuestionSet>>;

Deno.test("question set drops malformed and duplicate questions", () => {
  const set = parseQuestionSet({
    questions: [
      { key: "ok_1", text: "a" },
      { key: "Bad Key", text: "b" },
      { key: "ok_1", text: "dup" },
      { key: "no_text" },
      "junk",
    ],
  });
  assertEquals(
    set?.questions.map((q) => q.key),
    ["ok_1"],
  );
  assertEquals(parseQuestionSet({ questions: [] }), null);
  assertEquals(parseQuestionSet(null), null);
});

Deno.test("open questions skip answered ones", () => {
  assertEquals(openQuestionKeys(SET, { pain: "x", budget: " " }), ["budget"]);
});

Deno.test("model answer keeps only the set's keys", () => {
  const answer = parseAnswer(
    JSON.stringify({
      reply: "ומה התקציב?",
      answers: [
        { key: "pain", answer: "אין לידים" },
        { key: "other_org_field", answer: "x" },
        { key: "budget", answer: "  " },
      ],
      done: false,
    }),
    SET,
  );
  assertEquals(answer.answers, { pain: "אין לידים" });
  assertEquals(answer.done, false);
  assertThrows(() => parseAnswer('{"reply":""}', SET));
  assertThrows(() => parseAnswer("not json", SET));
});

Deno.test("prompt shows each question's status", () => {
  const prompt = onboardingPrompt(SET, { pain: "אין לידים" });
  assert(prompt.includes("[pain]"));
  assert(prompt.includes("נענתה: אין לידים"));
  assert(prompt.includes("[budget]"));
});

Deno.test("card text lists every question with its answer", () => {
  const text = answersText(SET, { pain: "אין לידים" });
  assert(text.includes("## בריף"));
  assert(text.includes("מה הכאב?\nאין לידים"));
  assert(text.includes("מה התקציב?\n(לא נענתה)"));
});

Deno.test("tokens are 64 hex characters and hash to sha256", async () => {
  const token = newToken();
  assert(isToken(token));
  assert(!isToken("abc"));
  assert(!isToken(token.toUpperCase()));
  assertEquals(
    await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
