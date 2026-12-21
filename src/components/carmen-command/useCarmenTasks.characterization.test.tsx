import { taskRows, tasksDb } from "./useCarmenTasks.test-fixture";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import {
  carmenTasksKey,
  useCarmenTasks,
  useTenantAgents,
} from "./useCarmenTasks";

// Next runs are computed from the clock; pin it where the snapshots were taken.
const NOW = new Date("2026-12-12T00:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  tasksDb.calls.length = 0;
  tasksDb.rows = structuredClone(taskRows);
  tasksDb.errors = {};
  tasksDb.rpcError = false;
  tasksDb.rpcReject = false;
  tasksDb.rpcFailure = null;
  tasksDb.automationFail = false;
  tasksDb.heartbeatFail = false;
  vi.spyOn(console, "error").mockImplementation((m: string) => {
    tasksDb.calls.push(["console", "error", m]);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function wrapper({ children }: { children: ReactNode }) {
  return withTestQuery(<>{children}</>);
}

/** Load the task list once and return it with the reads, in a stable order. */
async function load() {
  const { result } = renderHook(() => useCarmenTasks("tenant-a"), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  const calls = tasksDb.calls.map((c) => JSON.stringify(c)).sort();
  return [result.current.data, calls];
}

describe("useCarmenTasks characterization", () => {
  it("merges every source into rows", async () => {
    expect(carmenTasksKey("t")).toEqual(["carmen-tasks", "t"]);
    expect(await load()).toMatchSnapshot();
  });

  it("falls back to older columns on schema errors", async () => {
    tasksDb.errors = {
      agent_tasks: [{ message: "column next_run does not exist" }],
      goals: [{ code: "PGRST204" }],
    };
    expect(await load()).toMatchSnapshot();
  });

  it("surfaces failed sources instead of showing an incomplete task list", async () => {
    tasksDb.errors = { agent_tasks: [{ message: "permission denied" }] };
    const { result } = renderHook(() => useCarmenTasks("tenant-a"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toEqual({ message: "permission denied" });
    expect(result.current.data).toBeUndefined();
  });

  it("lists the tenant's agents, and reads nothing without a tenant", async () => {
    const agents = renderHook(() => useTenantAgents("tenant-a"), { wrapper });
    await waitFor(() => expect(agents.result.current.isSuccess).toBe(true));
    const none = renderHook(
      () => [useCarmenTasks(null), useTenantAgents(null)],
      { wrapper },
    );
    await new Promise((r) => setTimeout(r, 30));
    expect([
      agents.result.current.data,
      none.result.current.map((q) => q.fetchStatus),
      tasksDb.calls,
    ]).toMatchSnapshot();
  });
});
