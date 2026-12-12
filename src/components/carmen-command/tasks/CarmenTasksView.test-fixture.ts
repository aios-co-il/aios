import { vi } from "vitest";
import type { CarmenTaskRow } from "@/lib/carmenTaskRows";

/** Every call the view makes at its boundaries, and what it reads. */
const viewDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: [] as Array<unknown>,
  systemJobsVisible: true,
  maxParallel: null as number | null,
  fail: "",
}));

export { viewDb };

vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => viewDb.calls.push(["toast", "success", m]),
    error: (m: string) => viewDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("../useCarmenTasks", () => ({
  carmenTasksKey: (t: string | null) => ["carmen-tasks", t],
  useCarmenTasks: () => ({
    data: { rows: viewDb.rows, systemJobsVisible: viewDb.systemJobsVisible },
    isLoading: false,
    error: null,
  }),
}));
vi.mock("./automationSwitch", () => ({
  toggleAutomation: (t: string, id: string, on: boolean) => {
    viewDb.calls.push(["toggleAutomation", id, [t, on]]);
    return Promise.resolve();
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    rpc: (name: string, args: unknown) => {
      viewDb.calls.push(["rpc", name, args]);
      return Promise.resolve({ error: null });
    },
  },
}));

/** A chain that records each step; `fail` names the table that errors. */
function chain(table: string) {
  const res = () =>
    Promise.resolve({
      data: { max_concurrent_tasks: viewDb.maxParallel },
      error: viewDb.fail === table ? { message: `${table} failed` } : null,
    });
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    update: (v: unknown) => rec("update", v),
    upsert: (v: unknown, o: unknown) => rec("upsert", [v, o]),
    maybeSingle: () => rec("maybeSingle", null),
    then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
      res().then(ok, bad),
  };
  function rec(op: string, args: unknown) {
    viewDb.calls.push([table, op, args]);
    return q;
  }
  return q;
}

const row = (p: Partial<CarmenTaskRow> & Pick<CarmenTaskRow, "id">) => ({
  key: `${p.source ?? "agent_tasks"}:${p.id}`,
  kind: "one_off",
  source: "agent_tasks",
  title: `משימה ${p.id}`,
  subtitle: null,
  scheduleLabel: "פעם אחת",
  status: "waiting",
  enabled: true,
  lastRunAt: null,
  nextRunAt: null,
  executorLabel: null,
  updatedAt: null,
  raw: {},
  ...p,
});

/** Rows covering every source, kind and status the list shows. */
export const viewRows = [
  row({
    id: "t1",
    kind: "recurring",
    status: "paused",
    enabled: false,
    scheduleLabel: "כל יום",
    executorLabel: "כרמן",
    raw: {
      status: "paused",
      schedule_type: "recurring",
      cron_expression: "0 8 * * *",
      timezone: "Asia/Jerusalem",
    },
  }),
  row({
    id: "t2",
    status: "running",
    lastRunAt: "2026-12-11T10:00:00Z",
    subtitle: "תת כותרת",
  }),
  row({
    id: "t3",
    kind: "recurring",
    enabled: true,
    raw: { schedule_type: "recurring", cron_expression: "*/5 * * * *" },
  }),
  row({
    id: "t4",
    status: "done",
    enabled: null,
    updatedAt: "2026-12-10T10:00:00Z",
  }),
  row({
    id: "g1",
    source: "goals",
    kind: "goal",
    status: "running",
    enabled: true,
    scheduleLabel: "בלולאה",
  }),
  row({
    id: "g2",
    source: "goals",
    kind: "goal",
    status: "paused",
    enabled: false,
  }),
  row({
    id: "d1",
    source: "dev_tasks",
    kind: "dev",
    status: "draft",
    enabled: null,
  }),
  row({
    id: "a1",
    source: "automation",
    kind: "automation",
    status: "failed",
    enabled: true,
  }),
  row({
    id: "42",
    source: "cron_job",
    kind: "system",
    status: "scheduled",
    enabled: false,
    nextRunAt: "2026-12-12T00:00:00Z",
  }),
  row({ id: "t5", status: "cancelled", enabled: null }),
];
