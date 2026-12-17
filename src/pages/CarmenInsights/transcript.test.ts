import { describe, expect, it } from "vitest";
import { toTranscriptLines } from "./transcript";

describe("toTranscriptLines", () => {
  it("returns an empty list for non-array values", () => {
    expect(toTranscriptLines(null)).toEqual([]);
    expect(toTranscriptLines(undefined)).toEqual([]);
    expect(toTranscriptLines({ role: "user" })).toEqual([]);
  });

  it("reads role/content and the direction/message/text fallbacks", () => {
    expect(
      toTranscriptLines([
        { role: "assistant", content: "hello" },
        { direction: "outbound", message: "sent" },
        { direction: "inbound", text: "got it" },
        { role: "user", content: 3 },
      ]),
    ).toEqual([
      { fromAssistant: true, speaker: "assistant", text: "hello" },
      { fromAssistant: true, speaker: "outbound", text: "sent" },
      { fromAssistant: false, speaker: "inbound", text: "got it" },
      { fromAssistant: false, speaker: "user", text: 3 },
    ]);
  });

  it("keeps non-object entries as empty lines and drops nested values", () => {
    expect(
      toTranscriptLines(["x", null, { role: "user", content: { a: 1 } }]),
    ).toEqual([
      { fromAssistant: false, speaker: undefined, text: undefined },
      { fromAssistant: false, speaker: undefined, text: undefined },
      { fromAssistant: false, speaker: "user", text: undefined },
    ]);
  });
});
