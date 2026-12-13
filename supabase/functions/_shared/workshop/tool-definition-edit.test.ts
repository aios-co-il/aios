import { assertStrictEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { EDIT_TOOL } from "./tool-definition-edit.ts";

/** sha256 of the schema as the model receives it. */
async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

describe("workshop_edit_from_assets schema", () => {
  it("is the schema the model was given before it moved out of edit-tool.ts", async () => {
    // Taken from EDIT_TOOL in develop's edit-tool.ts before the move.
    assertStrictEquals(
      await digestOf(EDIT_TOOL),
      "11d3bacc0f46d384a17612574cb0bb5449b2c77c5c3c59530b198bd0a477c342",
    );
  });
});
