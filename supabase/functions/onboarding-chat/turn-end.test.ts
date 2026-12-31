import { assertEquals } from "jsr:@std/assert@1";
import { parseQuestionSet, type QuestionSet } from "./config.ts";
import { THANKS_REPLY, turnEnd } from "./turn-end.ts";

const SET = parseQuestionSet({
  questions: [
    { key: "goal", text: "מה המטרה?" },
    { key: "vision", text: "איפה העסק בעוד 10 שנים?" },
  ],
}) as QuestionSet;
const HALF = { goal: "לידים" };
const ALL = { goal: "לידים", vision: "רשת ארצית" };

/** The model's turn with these words. */
function said(reply: string, done = false) {
  return { reply, answers: {}, done };
}

Deno.test(
  "the chat stays open while its last message still asks something",
  () => {
    const asks = said("ואפשר להגיע לזה תוך 3 שנים?", true);
    assertEquals(turnEnd(SET, HALF, ALL, asks), {
      reply: asks.reply,
      ends: false,
    });
  },
);

Deno.test("the answer to that last question ends it, with a thank-you", () => {
  assertEquals(turnEnd(SET, ALL, ALL, said("תודה רבה, היה כיף!", true)), {
    reply: "תודה רבה, היה כיף!",
    ends: true,
  });
  assertEquals(turnEnd(SET, ALL, ALL, said("ומה עוד?")), {
    reply: THANKS_REPLY,
    ends: true,
  });
});

Deno.test("a closing message without thanks gets one", () => {
  assertEquals(turnEnd(SET, HALF, ALL, said("זהו, סיימנו.")), {
    reply: "זהו, סיימנו.\n\nתודה רבה!",
    ends: true,
  });
});

Deno.test("open questions keep the chat going unless he asked to stop", () => {
  assertEquals(turnEnd(SET, {}, HALF, said("הבא בתור.")).ends, false);
  assertEquals(turnEnd(SET, {}, HALF, said("תודה רבה!", true)).ends, true);
});
