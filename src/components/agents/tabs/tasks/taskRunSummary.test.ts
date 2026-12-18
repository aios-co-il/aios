import { describe, expect, it } from "vitest";
import type { AgentTaskRow } from "./taskMeta";
import { summarizeLastRun } from "./taskRunSummary";

/** A task row with only the fields the summary reads. */
function task(fields: Partial<AgentTaskRow>) {
  return { last_run: null, result: null, ...fields } as AgentTaskRow;
}

describe("summarizeLastRun", () => {
  it("marks a run that called a WhatsApp send tool as sent", () => {
    const summary = summarizeLastRun(
      task({
        last_run: "2026-12-01T10:00:00Z",
        result: { output: "done", tool_log: [{ name: "send_message" }] },
      }),
    );

    expect(summary).toEqual({ lastOutput: "done", sendStatus: "sent" });
  });

  it("marks a run with output but no send as no-send", () => {
    const summary = summarizeLastRun(
      task({
        last_run: "2026-12-01T10:00:00Z",
        result: { error: "boom", tools: [{ tool: "kb_search" }] },
      }),
    );

    expect(summary).toEqual({ lastOutput: "boom", sendStatus: "no-send" });
  });

  it("gives no send status to a task that never ran", () => {
    const summary = summarizeLastRun(task({ result: { output: "x" } }));

    expect(summary.sendStatus).toBeNull();
  });
});
