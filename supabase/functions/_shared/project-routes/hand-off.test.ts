import { assert, assertEquals } from "jsr:@std/assert@1";
import { handOffReply } from "./hand-off.ts";
import { SESSION_REFUSED } from "./route.ts";
import { sentLineProject } from "./hand-off-line.ts";

const PA = { label: "PA", emoji: null };

Deno.test("handOffReply", async (t) => {
  await t.step("says a refused message was not kept, to retry later", () => {
    const reply = handOffReply(PA, "failed", SESSION_REFUSED);
    assert(reply.startsWith("❌ PA לא זמין כרגע"));
    assert(reply.includes("נסו שוב מאוחר יותר"));
  });
  await t.step("asks to retry any other failure", () => {
    assertEquals(
      handOffReply(PA, "failed", "the message is too long"),
      "לא הצלחתי להעביר ל-PA כרגע. נסו שוב בעוד רגע.",
    );
  });
});

Deno.test("handOffReply for a parked message", () => {
  const reply = handOffReply(PA, "parked", SESSION_REFUSED);

  assert(reply.startsWith("⏳ PA לא קיבל עדיין"));
  assert(reply.includes("תישלח ברגע שהחיבור לפרויקט יחזור"));
  // A signed-out worker refuses too: the reply blames no session.
  assert(!reply.includes("התחלף"));
});

Deno.test(
  "handOffReply for a sent message names the project with its symbol",
  () => {
    const reply = handOffReply({ label: "לילו", emoji: "🐙" }, "sent");

    assertEquals(reply, "🐙 העברתי ל-לילו ✅ התשובה תגיע לכאן.");
    assertEquals(sentLineProject(reply), { label: "לילו", emoji: "🐙" });
    assertEquals(sentLineProject(handOffReply(PA, "sent")), {
      label: "PA",
      emoji: "🤖",
    });
  },
);

Deno.test("sentLineProject reads an older line without a symbol", () => {
  assertEquals(sentLineProject("העברתי ל-PA ✅ התשובה תגיע לכאן."), {
    label: "PA",
    emoji: "🤖",
  });
});

Deno.test("sentLineProject ignores every other line", () => {
  assertEquals(sentLineProject("העברתי ל-PA ✅ התשובה תגיע לכאן. ועוד"), null);
  assertEquals(sentLineProject(handOffReply(PA, "unconfirmed")), null);
  assertEquals(sentLineProject(undefined), null);
});
