import { beforeEach, describe, expect, it, vi } from "vitest";
import { executeAgentTask } from "./taskExecution";

const calls = vi.hoisted(() => ({
  from: vi.fn(),
  invoke: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("../../integrations/supabase/client", () => ({
  supabase: { from: calls.from, functions: { invoke: calls.invoke } },
}));

const task: Parameters<typeof executeAgentTask>[0] = {
  id: "task",
  agent_id: "agent",
  title: "Parent command",
  description: null,
  task_skills: [],
  task_mode: null,
  parallel_execution: true,
  parallel_subtasks: [],
  run_count: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  calls.from.mockReturnValue({ update: calls.update });
  calls.update.mockReturnValue({ eq: calls.eq });
  calls.eq.mockImplementation((column: string) =>
    column === "tenant_id"
      ? Promise.resolve({ error: null })
      : { eq: calls.eq },
  );
  calls.invoke.mockResolvedValue({
    data: { success: true, output: "done" },
    error: null,
  });
});

describe("task execution validation", () => {
  it("does not update or dispatch when stored parallel subtasks are malformed", async () => {
    await expect(
      executeAgentTask(
        { ...task, parallel_subtasks: [{ title: { bad: true } }] },
        "tenant",
        "Parent command",
      ),
    ).rejects.toThrow();
    expect(calls.from).not.toHaveBeenCalled();
    expect(calls.invoke).not.toHaveBeenCalled();
  });
  it("dispatches valid siblings and completes the task without running the parent", async () => {
    await executeAgentTask(
      { ...task, parallel_subtasks: [{ title: "First" }, { title: "Second" }] },
      "tenant",
      "Parent command",
    );
    expect(calls.invoke).toHaveBeenCalledTimes(2);
    expect(
      calls.invoke.mock.calls.map(([, options]) => options.body.command_text),
    ).toEqual([
      expect.stringContaining("First"),
      expect.stringContaining("Second"),
    ]);
    expect(calls.update.mock.calls[0][0].status).toBe("running");
    expect(calls.update.mock.calls[1][0].status).toBe("completed");
  });
});

it("waits for all parallel effects before recording a failed task with partial outcomes", async () => {
  const sibling: { finish: () => void } = {
    finish: () => {
      throw new Error("Sibling not started");
    },
  };
  calls.invoke.mockResolvedValueOnce({
    data: null,
    error: new Error("Dispatch failed"),
  });
  calls.invoke.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        sibling.finish = () =>
          resolve({
            data: { success: true, output: "Sibling finished" },
            error: null,
          });
      }),
  );
  const execution = executeAgentTask(
    { ...task, parallel_subtasks: [{ title: "Failed" }, { title: "Sibling" }] },
    "tenant",
    "Parent",
  );
  const rejection = expect(execution).rejects.toThrow(
    "One or more parallel subtasks failed",
  );
  await vi.waitFor(() => expect(calls.invoke).toHaveBeenCalledTimes(2));
  expect(calls.update).toHaveBeenCalledTimes(1);

  sibling.finish();
  await rejection;

  const failure = calls.update.mock.calls[1][0];
  expect(failure.status).toBe("failed");
  expect(failure.result.error).toBeTruthy();
  expect(failure.result.parallel_results).toEqual([
    { subtask: "Failed", error: "Dispatch failed" },
    {
      subtask: "Sibling",
      result: { success: true, output: "Sibling finished" },
    },
  ]);
  expect(calls.eq).toHaveBeenCalledWith("tenant_id", "tenant");
});
