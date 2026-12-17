import { afterEach, describe, expect, it, vi } from "vitest";
import { meetingBotNameForUi } from "./useMeetingBotIdentity";

describe("meetingBotNameForUi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("matches the edge name when Intl.Segmenter is missing", () => {
    vi.stubGlobal("Intl", { ...Intl, Segmenter: undefined });
    expect(meetingBotNameForUi("מיני מי")).toBe("מיני מי · מתמלל ומסכם");
  });
});
