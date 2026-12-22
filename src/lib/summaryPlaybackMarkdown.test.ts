import { describe, expect, it } from "vitest";

import {
  stripPlaybackFromSummary,
  withInAppPlaybackMarkdown,
} from "./summaryPlaybackMarkdown";

describe("summaryPlaybackMarkdown", () => {
  it("strips playback lines anywhere in the summary", () => {
    const link = "https://aios.co.il/t/acme/recordings?recording=id";
    const body = "## סיכום\n\nפרטים";
    const raw = `${body}\n\n[▶ הקלטת הפגישה](${link})\n`;
    expect(stripPlaybackFromSummary(raw)).toBe(body);
  });

  it("drops list bullets that only held a playback link", () => {
    const link = "https://aios.co.il/t/acme/recordings?recording=id";
    const raw = "- נקודה\n  - תת";
    const md = `- [▶ הקלטת הפגישה](${link})\n${raw}`;
    expect(stripPlaybackFromSummary(md)).toBe(raw);
  });

  it("keeps a line that is only a dash", () => {
    const raw = "```\na\n-\nb\n```";
    expect(stripPlaybackFromSummary(raw)).toBe(raw);
  });

  it("percent-encodes parentheses in playback URLs", () => {
    const md = withInAppPlaybackMarkdown("## סיכום", "rec(1)", "acme");
    expect(md).toContain("recording=rec%281%29");
    expect(md).not.toMatch(/recording=rec\(1\)/);
  });
});
