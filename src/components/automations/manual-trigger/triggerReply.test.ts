import { describe, expect, it } from "vitest";
import { triggerReplyContent } from "./triggerReply";

describe("triggerReplyContent", () => {
  it("unwraps a flow and skips null condition results", () => {
    expect(
      triggerReplyContent({
        results: [
          {
            response: {
              flow: true,
              steps: [
                null,
                { action_type: "email", success: false, error: "failed" },
              ],
            },
          },
        ],
      }),
    ).toBe("❌ email: failed");
  });

  it("reports failed runs through the dialog error path", () => {
    expect(() =>
      triggerReplyContent({ results: [{ success: false, error: "failed" }] }),
    ).toThrow("failed");
  });

  it("does not report malformed replies as success", () => {
    for (const reply of [null, {}, { results: [] }, { results: [42] }]) {
      expect(() => triggerReplyContent(reply)).toThrow();
    }
  });

  it("shows quiet-hours holds without a success message", () => {
    expect(triggerReplyContent({ held: true, skipped: "shabbat" })).toBe(
      "⏸ shabbat",
    );
  });

  it("retains nested agent output and other step results", () => {
    expect(
      triggerReplyContent({
        results: [
          {
            response: {
              flow: true,
              agent_output: "done",
              steps: [
                { action_type: "agent", success: true },
                { action_type: "email", success: true },
              ],
            },
          },
        ],
      }),
    ).toBe("done\n\n---\n✅ email");
  });
});
