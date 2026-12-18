import { vi } from "vitest";

/** Every call the tab makes at the Supabase boundary, in order. */
const runsDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: {} as Record<string, Array<Record<string, unknown>>>,
  failInvoke: false,
}));

export { runsDb };

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-a" }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => runsDb.calls.push(["toast", "success", m]),
    error: (m: string) => runsDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: {
      invoke: (name: string, opts: unknown) => {
        runsDb.calls.push(["invoke", name, opts]);
        return Promise.resolve(
          runsDb.failInvoke
            ? { data: null, error: new Error("replay failed") }
            : { data: { ok: true }, error: null },
        );
      },
    },
  },
}));

/** A query chain that records each step and answers with the table's rows. */
function chain(table: string) {
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    filter: (c: string, op: string, v: unknown) => rec("filter", [c, op, v]),
    order: (c: string, o: unknown) => rec("order", [c, o]),
    limit: (n: number) => rec("limit", n),
    then: (
      ok: (v: { data: unknown; error: null }) => unknown,
      bad?: (e: unknown) => unknown,
    ) =>
      Promise.resolve({ data: runsDb.rows[table] ?? null, error: null }).then(
        ok,
        bad,
      ),
  };
  function rec(step: string, args: unknown) {
    runsDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

const run = {
  current_step: 2,
  max_steps: 8,
  total_tokens_in: 100,
  total_tokens_out: 20,
  started_at: "2026-12-11T11:00:00Z",
  parent_run_id: null,
  replay_of_run_id: null,
};

/** Runs in every status (plus an unknown one), a sub-run and a replay. */
export const runRows = {
  agent_runs: [
    { ...run, id: "r1", status: "completed", goal: "דוח שבועי" },
    { ...run, id: "r2", status: "failed", goal: "שליחה", parent_run_id: "r1" },
    {
      ...run,
      id: "r3",
      status: "running",
      goal: "בדיקה",
      replay_of_run_id: "r1",
    },
    { ...run, id: "r4", status: "waiting_approval", goal: "אישור" },
    { ...run, id: "r5", status: "cancelled", goal: "בוטל" },
    { ...run, id: "r6", status: "weird", goal: "לא מוכר" },
  ],
  agent_action_log: [
    {
      id: "s1",
      step_index: 1,
      step_kind: "plan",
      thought: "לתכנן",
      duration_ms: 12,
    },
    {
      id: "s2",
      step_index: 2,
      step_kind: "tool",
      action_details: { tool_name: "list_leads", tool_input: { limit: 5 } },
      observation: { count: 3 },
      tokens_in: 40,
    },
    {
      id: "s3",
      step_index: 3,
      step_kind: "mystery",
      status: "error",
      observation: "נכשל",
      error_message: "timeout",
      tokens_in: 5,
      tokens_out: 2,
    },
  ],
};
