import { assert, assertEquals } from "jsr:@std/assert@1";
import { handOffReply } from "./hand-off.ts";
import { SESSION_REFUSED } from "./route.ts";

Deno.test("handOffReply", async (t) => {
  await t.step("says the project's session was replaced, not to retry", () => {
    const reply = handOffReply("PA", "failed", SESSION_REFUSED);
    assert(reply.startsWith("❌ PA לא זמין כרגע"));
    assert(reply.includes("אין טעם לנסות שוב"));
  });
  await t.step("asks to retry any other failure", () => {
    assertEquals(
      handOffReply("PA", "failed", "the message is too long"),
      "לא הצלחתי להעביר ל-PA כרגע. נסו שוב בעוד רגע.",
    );
  });
});

Deno.test("handOffReply for a parked message", () => {
  const reply = handOffReply("PA", "parked", SESSION_REFUSED);

  assert(reply.startsWith("⏳ PA לא קיבל עדיין"));
  assert(reply.includes("תישלח מעצמה"));
  assert(reply.includes('"חבר את כרמן"'));
});
