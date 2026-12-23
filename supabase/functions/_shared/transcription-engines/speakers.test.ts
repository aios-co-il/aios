import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { placeTextOnReference } from "./align-words.ts";
import { cleanHints } from "./hints.ts";
import { nameSpeakers } from "./name-speakers.ts";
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

describe("nameSpeakers", () => {
  it("gives each voice the name that says most of its words", () => {
    const named = nameSpeakers(
      [
        { start: 0.5, end: 3, speaker: "speaker_0", text: "שלום לכולם" },
        { start: 4.2, end: 6, speaker: "speaker_1", text: "מה המחיר?" },
        { start: 7, end: 8, speaker: "speaker_2", text: "רגע" },
      ],
      reference,
    );

    assertEquals(
      named.map((segment) => segment.speaker),
      ["דנה כהן", "אבי - ספורט", "speaker_2"],
    );
  });
});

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

  it("returns nothing without a reference", () => {
    assertEquals(placeTextOnReference("שלום", []), []);
  });
});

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
