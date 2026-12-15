import { describe, it } from "jsr:@std/testing@1/bdd";
import { assertEquals } from "jsr:@std/assert@1";
import { parseToolArguments } from "./tool-arguments.ts";

describe("tool arguments", () => {
  it("tool arguments parse JSON objects and fall back to an empty object", () => {
    assertEquals(parseToolArguments('{"query":"x","limit":3}'), {
      query: "x",
      limit: 3,
    });
    assertEquals(parseToolArguments(undefined), {});
    assertEquals(parseToolArguments(""), {});
    assertEquals(parseToolArguments("{bad"), {});
    assertEquals(parseToolArguments({ query: "x" }), {});
  });
});
