import { beforeEach, expect, it, vi } from "vitest";
import { resetAgentTask } from "./taskReplay";

const calls = vi.hoisted(() => ({
  from: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: calls.from },
}));
const task: Parameters<typeof resetAgentTask>[0] = {
  id: "task",
  parallel_execution: true,
  parallel_subtasks: [],
  result: null,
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
});

it("rejects invalid rerun configurations before clearing prior results", async () => {
  const confirmation = vi.fn().mockReturnValue(true);
  const prior = { output: "Prior result" };

  await expect(
    resetAgentTask(
      { ...task, result: prior, parallel_subtasks: [{ title: 42 }] },
      "tenant",
      confirmation,
    ),
  ).rejects.toThrow();

  expect(calls.from).not.toHaveBeenCalled();
  expect(confirmation).not.toHaveBeenCalled();
});

it("preserves partial outcomes when replay of successful work is declined", async () => {
  const confirmation = vi.fn().mockReturnValue(false);
  const previous = {
    output: "Successful output",
    parallel_results: [{ subtask: "Succeeded", result: { success: true } }],
  };

  const reset = await resetAgentTask(
    { ...task, result: previous, parallel_subtasks: [{ title: "Succeeded" }] },
    "tenant",
    confirmation,
  );

  expect(reset).toBe(false);
  expect(confirmation).toHaveBeenCalledOnce();
  expect(calls.from).not.toHaveBeenCalled();
});

it("resets validated tasks only within the current tenant", async () => {
  const reset = await resetAgentTask(
    { ...task, result: null, parallel_subtasks: [{ title: "Valid" }] },
    "tenant",
    vi.fn(),
  );

  expect(reset).toBe(true);
  expect(calls.update).toHaveBeenCalledWith({
    status: "pending",
    result: null,
    completed_at: null,
    started_at: null,
  });
  expect(calls.eq).toHaveBeenCalledWith("tenant_id", "tenant");
});

it("requires confirmation for an error-only dispatch whose remote effects are unknown", async () => {
  const confirmation = vi.fn().mockReturnValue(false);
  const result = {
    parallel_results: [{ subtask: "Send", error: "Response lost" }],
  };
  expect(
    await resetAgentTask(
      { ...task, result, parallel_subtasks: [{ title: "Send" }] },
      "tenant",
      confirmation,
    ),
  ).toBe(false);
  expect(confirmation).toHaveBeenCalledOnce();
  expect(calls.from).not.toHaveBeenCalled();
});
