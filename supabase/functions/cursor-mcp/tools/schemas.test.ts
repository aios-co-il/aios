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

Deno.test("cursor-mcp tool contracts", async (t) => {
  await t.step(
    "the tool list matches the expected contract digest",
    async () => {
      assertEquals(
        await digest(TOOLS),
        "3154f5da4b568fdcadcd768782982d50de0bb060562bf3a7e1f997954f7ae485",
      );
    },
  );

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
