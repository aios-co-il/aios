import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { TaskRunResult } from "./TaskRunResult";

it("shows failed-run partial outcomes and existing output without an extra click", () => {
  render(
    <TaskRunResult
      status="failed"
      result={{
        error: "Some work failed",
        parallel_results: [
          { subtask: "Sent report", result: { success: true } },
          { subtask: "Failed dispatch", error: "Dispatch failed" },
        ],
      }}
    >
      <span>Saved sibling output</span>
    </TaskRunResult>,
  );

  expect(screen.getByText("Saved sibling output")).toBeVisible();
  expect(screen.getByText("Sent report")).toBeVisible();
  expect(screen.getByText("הושלמה")).toBeVisible();
  expect(screen.getByText("Failed dispatch")).toBeVisible();
  expect(screen.getByText("נכשלה")).toBeVisible();
});

it("preserves the completed-result expand control", async () => {
  const user = userEvent.setup();
  render(
    <TaskRunResult status="completed" result={{ output: "Done" }}>
      <span>Saved output</span>
    </TaskRunResult>,
  );
  expect(screen.queryByText("Saved output")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "הצג תוצאה" }));

  expect(screen.getByText("Saved output")).toBeVisible();
});
