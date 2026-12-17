import { vi } from "vitest";

/** Every read the hook makes, and how each table answers. */
const tasksDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: {} as Record<string, unknown>,
  /** table -> errors to answer in turn before succeeding */
  errors: {} as Record<string, Array<{ message?: string; code?: string }>>,
  rpcError: false,
  rpcReject: false,
  rpcFailure: null as { code: string; message: string } | null,
  automationFail: false,
  heartbeatFail: false,
  logged: [] as Array<string>,
}));

export { tasksDb };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    rpc: (name: string) => {
      tasksDb.calls.push(["rpc", name, null]);
      if (tasksDb.rpcReject) {
        return Promise.reject(new Error("network unavailable"));
      }
      return Promise.resolve(
        tasksDb.rpcError || tasksDb.rpcFailure
          ? { data: null, error: tasksDb.rpcFailure ?? { message: "denied" } }
          : { data: tasksDb.rows.cron ?? [], error: null },
      );
    },
  },
}));
vi.mock("./tasks/automationSwitch", () => ({
  loadAutomationSettings: async (t: string) => {
    tasksDb.calls.push(["lib", "loadAutomationSettings", t]);
    if (tasksDb.automationFail) {
      throw new Error("automation read");
    }
    return [{ automation_key: "morning_brief", enabled: false }];
  },
}));
vi.mock("./tasks/heartbeatAutomationSwitch", () => ({
  loadHeartbeatAutomations: async (t: string) => {
    tasksDb.calls.push(["lib", "loadHeartbeatAutomations", t]);
    if (tasksDb.heartbeatFail) {
      throw new Error("heartbeat read");
    }
    return { fields: null, updatedAt: "2026-12-10T00:00:00Z" };
  },
}));

/** A query chain that records each step and answers per table. */
function chain(table: string) {
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    order: (c: string, o?: unknown) => rec("order", [c, o ?? null]),
    limit: (n: number) => rec("limit", n),
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) => {
      const error = tasksDb.errors[table]?.shift();
      return Promise.resolve(
        error
          ? { data: null, error }
          : { data: tasksDb.rows[table] ?? null, error: null },
      ).then(ok, bad);
    },
  };
  function rec(step: string, args: unknown) {
    tasksDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

export const taskRows = {
  agent_tasks: [
    {
      id: "t1",
      title: "דוח",
      status: "active",
      schedule_type: "cron",
      cron_expression: "0 8 * * *",
      enabled: true,
      task_mode: "run",
      ai_agents: { name: "כרמן" },
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-02T00:00:00Z",
    },
    {
      id: "t2",
      title: "התראה",
      status: "active",
      task_mode: "anomaly_alert",
      created_at: "2026-12-01T00:00:00Z",
    },
  ],
  goals: [
    {
      id: "g1",
      title: "יעד",
      status: "active",
      progress_percent: 40,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-03T00:00:00Z",
    },
  ],
  dev_tasks: [
    {
      id: "d1",
      title: "באג",
      status: "open",
      priority: "high",
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-04T00:00:00Z",
    },
  ],
  cron: [
    { jobid: 1, jobname: "pulse-daily", schedule: "0 6 * * *", active: true },
  ],
  ai_agents: [{ id: "a1", name: "כרמן", engine: "gem-flash" }],
};
