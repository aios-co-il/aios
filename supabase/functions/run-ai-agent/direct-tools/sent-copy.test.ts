import { assertEquals } from "jsr:@std/assert@1";
import { sentCopyMessage } from "./sent-copy.ts";

Deno.test("David's copy names the agent, the recipient and the text", () => {
  assertEquals(
    sentCopyMessage({
      caller: "claude",
      args: { recipient_name: "יוסי", message_text: "נדבר מחר" },
    }),
    "📤 claude שלח בשמך ליוסי:\n\nנדבר מחר",
  );
});
