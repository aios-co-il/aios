import { afterEach, describe, expect, it, vi } from "vitest";
import { resetMeetingBotGraphemeSegmenterForTests } from "../../supabase/functions/_shared/meeting-bot/bot-name.ts";
import { meetingBotNameForUi } from "./useMeetingBotIdentity";

describe("meetingBotNameForUi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMeetingBotGraphemeSegmenterForTests();
  });

  it("matches the edge name when Intl.Segmenter is missing", () => {
    vi.stubGlobal("Intl", { ...Intl, Segmenter: undefined });
    resetMeetingBotGraphemeSegmenterForTests();
    expect(meetingBotNameForUi("מיני מי")).toBe("מיני מי · מתמלל ומסכם");
  });

  it("keeps the suffix for long emoji input", () => {
    const name = meetingBotNameForUi("😀".repeat(500));
    expect(name.endsWith(" · מתמלל ומסכם")).toBe(true);
    expect(name.length).toBeLessThanOrEqual(100);
  });
});
