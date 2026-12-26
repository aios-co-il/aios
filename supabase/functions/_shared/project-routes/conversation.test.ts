import { assertEquals } from "jsr:@std/assert@1";
import { privateChatMark } from "./conversation.ts";

Deno.test("only the user's own private chat is marked private", () => {
  assertEquals(privateChatMark({ is_group: false }), { private_chat: true });
  assertEquals(privateChatMark({ is_group: true }), {});
  assertEquals(privateChatMark(null), {});
});
