import { assertEquals } from "jsr:@std/assert@1";
import {
  conversationOf,
  MAX_REPLIES_TEN_MINUTES,
  PERSON_HOLD_MS,
} from "./conversation.ts";
import { message, NOW } from "./lead-world.test-fixture.ts";

Deno.test("conversationOf", async (t) => {
  await t.step("orders the chat and drops the gateway's copy", () => {
    const { turns, newestInboundId } = conversationOf(
      [
        message("outbound", "שלום", 8),
        message("inbound", "תודה", 5),
        message("outbound", "שלום", 9),
        message("inbound", "היי", 10),
        message("inbound", "", 1),
      ].map(asRow),
      NOW,
    );
    assertEquals(turns, [
      { role: "user", content: "היי" },
      { role: "assistant", content: "שלום" },
      { role: "user", content: "תודה" },
    ]);
    assertEquals(newestInboundId, "inbound-5-תודה");
  });

  await t.step("lets the agent back in after the person's hold", () => {
    const hours = PERSON_HOLD_MS / 60_000;
    function at(minutes: number) {
      return conversationOf(
        [asRow(message("outbound", "רון", minutes, { send_kind: "chat" }))],
        NOW,
      ).hold;
    }
    assertEquals([at(hours - 1), at(hours + 1)], ["person_is_handling", null]);
  });

  await t.step("stops a loop with another bot", () => {
    const replies = Array.from({ length: MAX_REPLIES_TEN_MINUTES }, (_, i) =>
      asRow(message("outbound", `תשובה ${i}`, 1)),
    );
    assertEquals(conversationOf(replies, NOW).hold, "too_many_replies");
  });
});

type MessageRow = Parameters<typeof conversationOf>[0][number];

/** A fixture row as the message columns the module reads. */
function asRow(row: Record<string, unknown>): MessageRow {
  return {
    id: String(row.id),
    direction: String(row.direction),
    message_text: String(row.message_text),
    send_kind: row.send_kind === null ? null : String(row.send_kind),
    created_at: String(row.created_at),
  };
}
