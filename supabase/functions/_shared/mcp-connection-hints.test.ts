import { assertEquals } from "jsr:@std/assert@1";
import { shouldLoadMcpConnection } from "./carmen-token-optimizer.ts";

Deno.test("an MCP connection loads when the message speaks of its app", () => {
  assertEquals(shouldLoadMcpConnection("Gmail", "תבדקי את המייל"), true);
});

Deno.test(
  "an MCP connection stays out when the message is about no app",
  () => {
    assertEquals(shouldLoadMcpConnection("Gmail", "מה שלומך?"), false);
  },
);
