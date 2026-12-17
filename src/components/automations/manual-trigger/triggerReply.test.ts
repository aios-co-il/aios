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
      "⏸ האוטומציה ממתינה לסיום שעות השקט",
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
  it("keeps condition-skipped runs distinct from malformed replies", () => {
    expect(triggerReplyContent({ results: [null] })).toBe("⏭ האוטומציה דולגה");
    expect(triggerReplyContent({ results: [{ skipped: true }] })).toBe(
      "⏭ האוטומציה דולגה",
    );
  });

  it("honors an outer failure even when its response exists", () => {
    expect(() =>
      triggerReplyContent({
        results: [{ success: false, response: { output: "partial" } }],
      }),
    ).toThrow("האוטומציה נכשלה");
  });
  it("does not promise a queued delivery when holding failed", () => {
    expect(() =>
      triggerReplyContent({
        held: true,
        queued: false,
        not_queued: "queue_failed",
      }),
    ).toThrow("לא ניתן לשמור");
  });
});
