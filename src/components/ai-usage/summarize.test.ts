import { describe, expect, it } from "vitest";
import { summarizeUsage, type AiUsageRow } from "./summarize";

function row(
  source: string,
  model: string,
  calls: number,
  cost: number,
): AiUsageRow {
  return {
    day: "2026-12-23",
    source,
    model,
    calls,
    cost_usd: cost,
    tokens_in: 0,
    tokens_out: 0,
  };
}

describe("summarizeUsage", () => {
  it("adds up per use and per model, most expensive first", () => {
    const summary = summarizeUsage([
      row("aiTranscribe", "whisper-1", 10, 0.5),
      row("aiTranscribe", "whisper-1", 5, 0.25),
      row("carmen:whatsapp", "openai/gpt-5.4-mini", 3, 1),
      row("onboarding-chat", "gpt-5.4-mini", 2, 0.06),
    ]);
    expect(summary.byUse.map((u) => [u.key, u.calls])).toEqual([
      ["כרמן · whatsapp", 3],
      ["תמלול הודעות קוליות", 15],
      ["צ'אט אונבורדינג", 2],
    ]);
    expect(summary.byModel[0]).toEqual({
      key: "openai/gpt-5.4-mini",
      calls: 3,
      costUsd: 1,
    });
    expect(summary.total.calls).toBe(20);
    expect(summary.total.costUsd).toBeCloseTo(1.81);
  });

  it("names a row without a model and keeps an unknown source as written", () => {
    const summary = summarizeUsage([row("new-thing", "", 1, 0)]);
    expect(summary.byUse[0].key).toBe("new-thing");
    expect(summary.byModel[0].key).toBe("לא ידוע");
  });
});
