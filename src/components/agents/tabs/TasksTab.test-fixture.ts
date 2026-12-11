import { vi } from "vitest";

/** Every call the tab makes at the Supabase boundary, in order. */
const tasksDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: [] as Array<Record<string, unknown>>,
}));

export { tasksDb };

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-a" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t${path}` }),
}));
vi.mock("react-router-dom", () => ({
  useNavigate: () => (to: string) => tasksDb.calls.push(["nav", to, null]),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => tasksDb.calls.push(["toast", "success", m]),
    error: (m: string) => tasksDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: {
      invoke: (name: string, opts: unknown) => {
        tasksDb.calls.push(["invoke", name, opts]);
        return Promise.resolve({ error: null });
      },
    },
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: "user-a" } } }),
    },
  },
}));

/** A query chain that records each step and answers with the task rows. */
function chain(table: string) {
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    order: (c: string, o: unknown) => rec("order", [c, o]),
    delete: () => rec("delete", null),
    insert: (p: unknown) => {
      tasksDb.calls.push([table, "insert", p]);
      return Promise.resolve({ error: null });
    },
    then: (
      ok: (v: { data: unknown; error: null }) => unknown,
      bad?: (e: unknown) => unknown,
    ) => Promise.resolve({ data: tasksDb.rows, error: null }).then(ok, bad),
  };
  function rec(op: string, args: unknown) {
    tasksDb.calls.push([table, op, args]);
    return q;
  }
  return q;
}

const base = {
  agent_id: "agent-a",
  description: null,
  scheduled_at: null,
  last_run: null,
  cron_expression: null,
  run_count: 0,
  result: null,
  created_at: "2026-12-10T08:00:00Z",
};

/** Tasks covering every status, schedule type and last-run summary. */
export const sampleTasks = [
  {
    ...base,
    id: "t1",
    title: "שלח דוח",
    status: "pending",
    schedule_type: "immediate",
  },
  {
    ...base,
    id: "t2",
    title: "תזכורת",
    description: "לשלוח לדוד",
    status: "scheduled",
    schedule_type: "once",
    scheduled_at: "2026-12-12T07:30:00Z",
  },
  {
    ...base,
    id: "t3",
    title: "סריקה יומית",
    status: "completed",
    schedule_type: "recurring",
    cron_expression: "0 9 * * *",
    run_count: 4,
    last_run: "2026-12-11T07:00:00Z",
    result: { last_output: "בוצע", tool_log: [{ name: "send_message" }] },
  },
  {
    ...base,
    id: "t4",
    title: "ניתוח",
    status: "failed",
    schedule_type: "scheduled",
    last_run: "2026-12-11T06:00:00Z",
    result: { error: "x".repeat(900) },
  },
  {
    ...base,
    id: "t5",
    title: "רץ עכשיו",
    status: "running",
    schedule_type: null,
  },
  {
    ...base,
    id: "t6",
    title: "מוזר",
    status: "weird",
    schedule_type: "custom",
  },
];
