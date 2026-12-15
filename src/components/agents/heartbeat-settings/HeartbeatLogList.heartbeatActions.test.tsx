import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { HeartbeatLogList } from "./HeartbeatLogList";

it("renders valid actions and skips malformed siblings", () => {
  render(
    <HeartbeatLogList
      logs={[
        {
          id: "log",
          tenant_id: "tenant",
          agent_id: null,
          created_at: "2026-12-01T09:30:00Z",
          triggered_at: "2026-12-01T09:30:00Z",
          duration_ms: null,
          llm_calls: null,
          llm_cost_usd: null,
          run_kind: "heartbeat",
          stats: null,
          status: "completed",
          summary: null,
          tasks_reviewed: 1,
          actions_taken: [
            { type: "reminder_sent", task_title: "Valid task" },
            null,
            { type: 42, task_title: "Invalid task" },
          ],
        },
      ]}
    />,
  );

  expect(screen.getByText("Valid task")).toBeVisible();
  expect(screen.queryByText("Invalid task")).not.toBeInTheDocument();
});
