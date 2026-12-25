import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { withRecentTurns } from "./route-run-to-org-claude.ts";

Deno.test("withRecentTurns sends a new chat's message as it is", () => {
  assertEquals(withRecentTurns([], "היו לידים היום?"), "היו לידים היום?");
});

Deno.test("withRecentTurns adds the chat's last six turns, cut short", () => {
  const history = Array.from({ length: 8 }, (_, i) => ({
    role: i % 2 ? ("assistant" as const) : ("user" as const),
    content: `turn ${i} ${"x".repeat(900)}`,
  }));
  const text = withRecentTurns(history, "ומה עכשיו?");
  assertEquals(text.includes("turn 1 "), false);
  assertStringIncludes(text, "turn 2 ");
  assertStringIncludes(text, "turn 7 ");
  assertEquals(text.includes("x".repeat(801)), false);
  assertEquals(text.endsWith("ההודעה החדשה:\nומה עכשיו?"), true);
});
