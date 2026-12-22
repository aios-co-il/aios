import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { resetWorld, world } from "./manualTriggerWorld.test-fixture";
import { useManualTrigger } from "./useManualTrigger";

beforeEach(resetWorld);

/** Send through the same hook the dialog's run button uses. */
async function runReply(data: unknown) {
  world.replies = [{ data, error: null }];
  const { wrapper } = createTestQueryHarness();
  const { result } = renderHook(() => useManualTrigger(true, "automation"), {
    wrapper,
  });
  act(() => result.current.setCommandText("run"));

  await act(() => result.current.handleRun());
  return result.current.messages;
}

describe("manual trigger outcomes", () => {
  it("routes malformed answers through the dialog's error bubble", async () => {
    const messages = await runReply({ results: [] });

    expect(messages[1].content).toContain("❌ שגיאה:");
    expect(messages[1].content).not.toContain("בהצלחה");
  });

  it("shows a hold as pending in the actual dialog state", async () => {
    const messages = await runReply({ held: true, skipped: "shabbat" });

    expect(messages[1].content).toBe("⏸ האוטומציה ממתינה לסיום שעות השקט");
  });
});
