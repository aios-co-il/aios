import { vi } from "vitest";

/** Every call the tab makes at the Supabase boundary, in order. */
const supervisorDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: {} as Record<string, Array<Record<string, unknown>>>,
  fail: "" as string,
  tenantId: "tenant-a" as string | null,
  invokeResult: { delegations: [1, 2] } as unknown,
}));

export { supervisorDb };

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: supervisorDb.tenantId }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => supervisorDb.calls.push(["toast", "success", m]),
    error: (m: string) => supervisorDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: {
      invoke: (name: string, opts: unknown) => {
        supervisorDb.calls.push(["invoke", name, opts]);
        if (supervisorDb.fail === "invoke") {
          return Promise.resolve({
            data: null,
            error: new Error("run failed"),
          });
        }
        return Promise.resolve({
          data: supervisorDb.invokeResult,
          error: null,
        });
      },
    },
  },
}));

/** A query chain that records each step and answers with the table's rows. */
function chain(table: string) {
  let op = "select";
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    neq: (c: string, v: unknown) => rec("neq", [c, v]),
    filter: (c: string, o: string, v: unknown) => rec("filter", [c, o, v]),
    order: (c: string, o: unknown) => rec("order", [c, o]),
    insert: (p: unknown) => write("insert", p),
    update: (p: unknown) => write("update", p),
    delete: () => write("delete", null),
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) =>
      Promise.resolve({
        data: op === "select" ? (supervisorDb.rows[table] ?? []) : null,
        error:
          supervisorDb.fail === `${table}.${op}`
            ? new Error(`${table}.${op} failed`)
            : null,
      }).then(ok, bad),
  };
  function rec(step: string, args: unknown) {
    supervisorDb.calls.push([table, step, args]);
    return q;
  }
  function write(step: string, args: unknown) {
    op = step;
    return rec(step, args);
  }
  return q;
}

/** Candidates and links covering every row shape the tab renders. */
export const supervisorRows = {
  ai_agents: [
    { id: "c1", name: "סוכן מכירות", talent: "sales" },
    { id: "c2", name: "סוכן תמיכה", talent: "support" },
  ],
  agent_supervisors: [
    {
      id: "l1",
      enabled: true,
      priority: 5,
      routing_hint: "שאלות מחיר",
      child: { id: "c1", name: "סוכן מכירות" },
    },
    { id: "l2", enabled: false, priority: 1, routing_hint: null, child: null },
  ],
};
