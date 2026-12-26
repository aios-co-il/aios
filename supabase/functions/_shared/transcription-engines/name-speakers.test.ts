import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { nameSpeakers } from "./name-speakers.ts";
import { parseTranscriptLines } from "./transcript-lines.ts";

const reference = parseTranscriptLines(
  [
    "[00:00] דנה כהן: שלום לכולם",
    "[00:04] אבי - ספורט: מה המחיר",
    "[1:00:10] דנה כהן: מאה שקל",
  ].join("\n"),
);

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

  it("keeps names straight when speakers change within a second", () => {
    // Recall floors times: a turn that starts at 10.4 reads 00:10, while the
    // voice before it ends at 10.3.
    const turns = Array.from({ length: 20 }, (_, i) => ({
      start: i * 2.6 + 0.4,
      end: (i + 1) * 2.6 + 0.3,
      speaker: `speaker_${i % 2}`,
      text: "כן בסדר גמור נמשיך הלאה",
    }));
    const lines = turns.map((turn, i) => ({
      at: Math.floor(turn.start),
      speaker: i % 2 ? "אבי" : "דנה",
      text: turn.text,
    }));

    const named = nameSpeakers(turns, lines);

    assertEquals(
      named.map((turn) => turn.speaker),
      lines.map((line) => line.speaker),
    );
  });
});
