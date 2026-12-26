import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { placeTextOnReference } from "./align-words.ts";
import { parseTranscriptLines } from "./transcript-lines.ts";

const reference = parseTranscriptLines(
  [
    "[00:00] דנה כהן: שלום לכולם",
    "[00:04] אבי - ספורט: מה המחיר",
    "[1:00:10] דנה כהן: מאה שקל",
  ].join("\n"),
);

describe("placeTextOnReference", () => {
  it("takes speakers and times from shared words and keeps the engine's words", () => {
    const placed = placeTextOnReference(
      "שלום לכולם. אז מה המחיר? מאה שקלים שקל",
      reference,
    );

    assertEquals(
      placed.map(({ start, speaker, text }) => ({ start, speaker, text })),
      [
        { start: 0, speaker: "דנה כהן", text: "שלום לכולם. אז" },
        { start: 4, speaker: "אבי - ספורט", text: "מה המחיר?" },
        { start: 3610, speaker: "דנה כהן", text: "מאה שקלים שקל" },
      ],
    );
  });

  it("returns nothing when no word is shared", () => {
    assertEquals(placeTextOnReference("אחר לגמרי", reference), []);
    assertEquals(placeTextOnReference("שלום", []), []);
  });
});
