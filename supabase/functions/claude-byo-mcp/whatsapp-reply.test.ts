import { assertEquals } from "jsr:@std/assert@1";
import { parseReplyArgs } from "./whatsapp-reply.ts";

const ok = {
  request_id: "6ad8f321-25db-4a04-8e44-e57a7c8961b2",
  reply_key: "a".repeat(36),
  text: " שלום ",
};

Deno.test("parseReplyArgs takes the request, its key and the text", () => {
  assertEquals(parseReplyArgs(ok), {
    requestId: ok.request_id,
    replyKey: ok.reply_key,
    text: "שלום",
  });
  assertEquals(
    (parseReplyArgs({ ...ok, text: "x".repeat(5000) }) as { text: string }).text
      .length,
    4000,
  );
});

Deno.test("parseReplyArgs refuses a bad id, key or empty text", () => {
  assertEquals("error" in parseReplyArgs({ ...ok, request_id: "x" }), true);
  assertEquals("error" in parseReplyArgs({ ...ok, reply_key: "short" }), true);
  assertEquals("error" in parseReplyArgs({ ...ok, text: "  " }), true);
  assertEquals("error" in parseReplyArgs({}), true);
});
