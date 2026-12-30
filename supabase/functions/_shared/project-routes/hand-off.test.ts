import { assert, assertEquals } from "jsr:@std/assert@1";
import { handOffReply } from "./hand-off-reply.ts";
import { SESSION_REFUSED } from "./route.ts";
import {
  ownClaudeSentLine,
  sentLineProject,
  withoutSentLines,
} from "./hand-off-line.ts";

const PA = { label: "PA", emoji: null };
const CTO = { label: "CTO", emoji: "🛠️" };

Deno.test("handOffReply", async (t) => {
  await t.step("says a refused message was not kept, to retry later", () => {
    const reply = handOffReply(PA, "failed", SESSION_REFUSED);
    assert(reply.startsWith("הסוכן PA לא זמין כרגע"));
    assert(reply.includes("❌"));
    assert(reply.includes("נסו שוב מאוחר יותר"));
  });
  await t.step("a Latin label still opens with a Hebrew word", () => {
    const reply = handOffReply(CTO, "failed", SESSION_REFUSED);
    assert(reply.startsWith("הסוכן CTO לא זמין כרגע"));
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

  assert(reply.startsWith("הסוכן PA עדיין לא קיבל"));
  assert(reply.includes("ואנסה שוב בשעה הקרובה"));
  // A signed-out worker refuses too: the reply blames no session.
  assert(!reply.includes("התחלף"));

  const ctoParked = handOffReply(CTO, "parked");
  assert(ctoParked.startsWith("הסוכן CTO עדיין לא קיבל"));
});

Deno.test(
  "handOffReply for a sent message names the project with its symbol",
  () => {
    const reply = handOffReply({ label: "לילו", emoji: "🐙" }, "sent");

    assertEquals(reply, "העברתי ל-לילו 🐙 התשובה תגיע לכאן.");
    assertEquals(sentLineProject(reply), { label: "לילו", emoji: "🐙" });
    assertEquals(sentLineProject(handOffReply(PA, "sent")), {
      label: "PA",
      emoji: "",
    });
    assertEquals(handOffReply(PA, "sent"), "העברתי ל-PA התשובה תגיע לכאן.");
    assertEquals(sentLineProject("העברתי ל-מסכם ומתמלל התשובה תגיע לכאן."), {
      label: "מסכם ומתמלל",
      emoji: "",
    });
  },
);

Deno.test("sentLineProject reads an older line without a symbol", () => {
  assertEquals(sentLineProject("העברתי ל-PA ✅ התשובה תגיע לכאן."), {
    label: "PA",
    emoji: "",
  });
});

Deno.test("sentLineProject ignores every other line", () => {
  assertEquals(sentLineProject("העברתי ל-PA ✅ התשובה תגיע לכאן. ועוד"), null);
  assertEquals(sentLineProject(handOffReply(PA, "unconfirmed")), null);
  assertEquals(sentLineProject(undefined), null);
});

Deno.test("handOffReply on WhatsApp says only that she is checking", () => {
  assertEquals(
    handOffReply({ label: "לילו", emoji: "🐙" }, "sent", undefined, true),
    "רגע, בודקת.",
  );
  assertEquals(
    sentLineProject(handOffReply({ label: "לילו", emoji: "🐙" }, "sent")),
    { label: "לילו", emoji: "🐙" },
  );
});

Deno.test("sentLineProject reads a line that follows other words", () => {
  // Seen in Production: the fast lane's "on it" and the line in one answer.
  assertEquals(
    sentLineProject("רגע, אני על זה.\n\nהעברתי ל-לילו 🐙 התשובה תגיע לכאן."),
    { label: "לילו", emoji: "🐙" },
  );
  assertEquals(sentLineProject("בוצע.\n\nהעברתי ל-CTO את הבקשה."), null);
});

Deno.test("sentLineProject reads the member's own Claude line", () => {
  assertEquals(sentLineProject(ownClaudeSentLine("קלוד שלי")), {
    label: "קלוד שלי",
    emoji: "",
  });
});

Deno.test("withoutSentLines keeps every real turn", () => {
  const user = { role: "user", content: "מה בלוז?" };
  const answer = { role: "assistant", content: "פנוי" };
  const sent = {
    role: "assistant",
    content: handOffReply({ label: "לילו", emoji: null }, "sent"),
  };
  const quoted = { role: "user", content: `מה זה אומר?\n\n${sent.content}` };
  assertEquals(withoutSentLines([user, sent, answer, quoted]), [
    user,
    answer,
    quoted,
  ]);
});
