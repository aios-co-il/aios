import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetAgentTask } from "./taskReplay";

const calls = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: calls.from },
}));
type Task = Parameters<typeof resetAgentTask>[0];
const task: Task = {
  id: "task",
  parallel_execution: true,
  parallel_subtasks: [{ title: "Valid" }],
  result: null,
  status: "failed",
  run_count: 1,
  started_at: null,
  completed_at: null,
};
let stored: Task & { tenant_id: string; updated_at: string };
let writes = 0;

/** Match the snapshot filters before applying any reset to the stored attempt. */
function resetQuery(patch: Partial<Task>) {
  const filters: Array<(row: typeof stored) => boolean> = [];
  const query = {
    eq(column: keyof typeof stored, value: unknown) {
      filters.push((row) =>
        column === "result"
          ? JSON.stringify(row.result) === value
          : row[column] === value,
      );
      return query;
    },
    is(column: keyof typeof stored, value: null) {
      filters.push((row) => row[column] === value);
      return query;
    },
    async maybeSingle() {
      return {
        data: filters.every((matches) => matches(stored))
          ? structuredClone(stored)
          : null,
        error: null,
      };
    },
    async select() {
      if (!filters.every((matches) => matches(stored))) {
        return { data: [], error: null };
      }
      writes++;
      Object.assign(stored, patch);
      return { data: [{ id: stored.id }], error: null };
    },
  };
  return query;
}

describe("task replay", () => {
  beforeEach(() => {
    stored = {
      ...structuredClone(task),
      tenant_id: "tenant",
      updated_at: "2026-12-16T20:00:00Z",
    };
    writes = 0;
    vi.clearAllMocks();
    calls.from.mockReturnValue({
      update: resetQuery,
      select: () => resetQuery({}),
    });
  });

  it("rejects invalid configurations before writes or confirmation", async () => {
    const confirm = vi.fn().mockReturnValue(true);
    await expect(
      resetAgentTask(
        { ...task, parallel_subtasks: [{ title: 42 }] },
        "tenant",
        confirm,
      ),
    ).rejects.toThrow();
    expect(calls.from).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });

  it.each([
    { subtask: "Succeeded", result: { success: true } },
    { subtask: "Uncertain", error: "Response lost" },
  ])("preserves outcomes when replay is declined: %j", async (outcome) => {
    stored.result = { parallel_results: [outcome] };
    const snapshot = structuredClone(stored);
    const confirm = vi.fn().mockReturnValue(false);
    expect(await resetAgentTask(snapshot, "tenant", confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
    expect(stored).toEqual(snapshot);
    expect(writes).toBe(0);
  });

  it("resets an unchanged attempt within the current tenant", async () => {
    expect(await resetAgentTask(task, "tenant", vi.fn())).toBe(true);
    expect(stored.status).toBe("pending");
    expect(writes).toBe(1);
  });

  it("cannot reset the task in another tenant", async () => {
    await expect(resetAgentTask(task, "other-tenant", vi.fn())).rejects.toThrow(
      "Task attempt changed",
    );
    expect(writes).toBe(0);
  });

  it("refuses the editor's old result when a newer attempt has completed", async () => {
    const snapshot = {
      ...task,
      result: {
        parallel_results: [{ subtask: "Old", result: { success: false } }],
      },
    };
    stored = {
      ...stored,
      run_count: 2,
      completed_at: "2026-12-16T20:00:00Z",
      result: { output: "New successful result" },
    };
    const current = structuredClone(stored);
    const confirm = vi.fn();
    await expect(resetAgentTask(snapshot, "tenant", confirm)).rejects.toThrow(
      "Task attempt changed",
    );
    expect(stored).toEqual(current);
    expect(writes).toBe(0);
  });

  it("refuses a result that changes after confirmation even within the same attempt", async () => {
    stored.result = {
      parallel_results: [{ subtask: "Done", result: { success: true } }],
    };
    const snapshot = structuredClone(stored);
    const confirm = vi.fn(() => {
      stored.result = { output: "Late completion" };
      stored.updated_at = "2026-12-16T20:01:00Z";
      return true;
    });
    await expect(resetAgentTask(snapshot, "tenant", confirm)).rejects.toThrow(
      "Task attempt changed",
    );
    expect(stored.result).toEqual({ output: "Late completion" });
    expect(writes).toBe(0);
  });
});
