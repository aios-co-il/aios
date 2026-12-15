import { assertEquals } from "jsr:@std/assert@1";

import { TOOL_HANDLERS } from "./handlers.ts";
import { TOOLS } from "./schemas.ts";

/** The SHA-256 of the tool list, as tools/list sends it. */
async function digest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("grok-mcp tool contracts", async (t) => {
  await t.step("the tool list is unchanged since the split", async () => {
    assertEquals(
      await digest(TOOLS),
      "557641cb03e5c65d29d4a3fe8ffbaf15b60a9ed0cef9391094f295ae1c3b5b40",
    );
  });

  await t.step(
    "every listed tool has a handler and no handler is unlisted",
    () => {
      assertEquals(
        Object.keys(TOOL_HANDLERS).sort(),
        TOOLS.map((tool) => tool.name).sort(),
      );
    },
  );
});
