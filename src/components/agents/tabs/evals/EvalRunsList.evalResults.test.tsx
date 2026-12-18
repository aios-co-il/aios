import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { EvalRunsList } from "./EvalRunsList";

it("shows a string false verdict as a failed case", async () => {
  render(
    <EvalRunsList
      runs={[
        {
          id: "run",
          agent_id: "agent",
          eval_id: "eval",
          tenant_id: "tenant",
          started_at: "2026-12-01T09:30:00Z",
          completed_at: null,
          avg_score: 1,
          passed_cases: 0,
          total_cases: 1,
          status: "completed",
          results: [{ passed: "false", score: 1, input: "Question" }],
        },
      ]}
    />,
  );

  await userEvent.click(screen.getByRole("button"));

  expect(screen.getByText("Question")).toBeVisible();
  expect(document.querySelector(".text-destructive")).toBeInTheDocument();
  expect(document.querySelector(".text-green-500")).not.toBeInTheDocument();
});
