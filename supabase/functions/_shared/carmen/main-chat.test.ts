import { assertEquals } from "jsr:@std/assert@1";
import { allowedRoutes } from "./brain-access.ts";
import { chatRoutes, isMainAgentChat } from "./main-chat.ts";

const cursor = { slug: "cursor", config: {} };
const internal = { slug: "internal", config: {} };
const main = { slug: "internal", config: { main_chat: true } };

Deno.test("an org with a main agent chat lists her alone", () => {
  assertEquals(chatRoutes([cursor, main]), [main]);
  assertEquals(isMainAgentChat(chatRoutes([cursor, main])), true);
});

Deno.test("any other org keeps its brains", () => {
  assertEquals(chatRoutes([cursor, internal]), [cursor, internal]);
  assertEquals(isMainAgentChat([cursor, internal]), false);
  assertEquals(isMainAgentChat([cursor]), false);
  assertEquals(
    chatRoutes([{ slug: "cursor", config: { main_chat: true } }, internal])
      .length,
    2,
  );
});

Deno.test("a user without the main brain keeps only their own brains", () => {
  const row = { enabled: true, brain_access: { cursor: "full" } };

  assertEquals(chatRoutes(allowedRoutes([cursor, main], row)), [cursor]);
});
