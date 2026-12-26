import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { cleanHints } from "./hints.ts";

describe("cleanHints", () => {
  it("keeps unique names both engines accept", () => {
    assertEquals(
      cleanHints([
        "דנה",
        "דנה",
        null,
        "<b>רון</b>",
        "א",
        "x".repeat(51),
        "one two three four five six",
      ]),
      ["דנה", "b רון /b"],
    );
  });
});
