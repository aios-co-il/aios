import { assertEquals } from "jsr:@std/assert@1";
import { isEchoOfLastReply } from "./session-lookup.ts";

const session = {
  conversation_history: [
    { role: "user", content: "hi" },
    { role: "assistant", content: "Hello there friend" },
  ],
};

Deno.test("isEchoOfLastReply spots Carmen's own reply coming back", () => {
  assertEquals(
    isEchoOfLastReply(session, { message_text: "Hello there" }),
    true,
  );
  assertEquals(
    isEchoOfLastReply(session, { message_text: " Hello there friend " }),
    true,
  );
  assertEquals(isEchoOfLastReply(session, { message_text: "hi" }), false);
  assertEquals(
    isEchoOfLastReply({ conversation_history: [] }, { message_text: "x" }),
    false,
  );
});
