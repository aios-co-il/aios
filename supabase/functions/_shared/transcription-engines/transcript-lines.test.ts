import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { parseTranscriptLines } from "./transcript-lines.ts";

const reference = parseTranscriptLines(
  [
    "[00:00] דנה כהן: שלום לכולם",
    "[00:04] אבי - ספורט: מה המחיר",
    "[1:00:10] דנה כהן: מאה שקל",
  ].join("\n"),
);

describe("parseTranscriptLines", () => {
  it("reads hours, names and text, and skips other lines", () => {
    assertEquals(reference[2], {
      at: 3610,
      speaker: "דנה כהן",
      text: "מאה שקל",
    });
    assertEquals(parseTranscriptLines("no speaker line"), []);
    assertEquals(parseTranscriptLines(null), []);
  });
});
