import { beforeEach, describe, expect, it, vi } from "vitest";
import { tasksDb } from "../../useCarmenTasks.test-fixture";
import { loadCarmenTasks } from "./loadCarmenTasks";

beforeEach(() => {
  tasksDb.errors = {};
  tasksDb.rows = {};
  tasksDb.calls = [];
  tasksDb.rpcError = false;
  tasksDb.rpcReject = false;
  tasksDb.rpcFailure = null;
  tasksDb.automationFail = false;
  tasksDb.heartbeatFail = false;
});

describe("task source failures", () => {
  it.each(["agent_tasks", "goals", "dev_tasks"])(
    "rejects an ordinary %s failure",
    async (table) => {
      tasksDb.errors[table] = [
        { code: "XX000", message: "database unavailable" },
      ];
      await expect(loadCarmenTasks("tenant")).rejects.toMatchObject({
        code: "XX000",
      });
    },
  );

  it("rejects unexpected cron errors", async () => {
    tasksDb.rpcError = true;
    await expect(loadCarmenTasks("tenant")).rejects.toMatchObject({
      message: "denied",
    });
  });

  it.each(["42501", "P0001"])(
    "hides system jobs for denied cron access %s",
    async (code) => {
      tasksDb.rpcFailure = { code, message: "permission denied" };
      await expect(loadCarmenTasks("tenant")).resolves.toMatchObject({
        systemJobsVisible: false,
      });
    },
  );

  it("does not hide other P0001 failures", async () => {
    tasksDb.rpcFailure = { code: "P0001", message: "unexpected cron failure" };
    await expect(loadCarmenTasks("tenant")).rejects.toMatchObject({
      code: "P0001",
    });
  });

  it("propagates a rejected cron request", async () => {
    tasksDb.rpcReject = true;
    await expect(loadCarmenTasks("tenant")).rejects.toThrow(
      "network unavailable",
    );
  });

  it("keeps tenant filters and automation defaults", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    tasksDb.automationFail = true;
    tasksDb.heartbeatFail = true;
    const result = await loadCarmenTasks("tenant");
    expect(result.systemJobsVisible).toBe(false);
    expect(result.rows.some((row) => row.source === "automation")).toBe(true);
    expect(tasksDb.calls).toContainEqual([
      "agent_tasks",
      "eq",
      ["tenant_id", "tenant"],
    ]);
    log.mockRestore();
  });
});
