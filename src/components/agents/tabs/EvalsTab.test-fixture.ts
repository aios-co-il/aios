import { vi } from "vitest";

/** Every call the tab makes at the Supabase boundary, in order. */
const evalsDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: {} as Record<string, Array<Record<string, unknown>>>,
  fail: "" as string,
  invokeResult: null as unknown,
}));

export { evalsDb };

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-a" }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => evalsDb.calls.push(["toast", "success", m]),
    error: (m: string) => evalsDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: {
      invoke: (name: string, opts: unknown) => {
        evalsDb.calls.push(["invoke", name, opts]);
        if (evalsDb.fail === "invoke") {
          return Promise.resolve({
            data: null,
            error: new Error("run failed"),
          });
        }
        return Promise.resolve({ data: evalsDb.invokeResult, error: null });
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
    order: (c: string, o: unknown) => rec("order", [c, o]),
    limit: (n: number) => rec("limit", n),
    delete: () => {
      op = "delete";
      return rec("delete", null);
    },
    insert: (p: unknown) => {
      evalsDb.calls.push([table, "insert", p]);
      return Promise.resolve({ error: failure(`${table}.insert`) });
    },
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) =>
      Promise.resolve({
        data: op === "select" ? (evalsDb.rows[table] ?? []) : null,
        error: failure(`${table}.${op}`),
      }).then(ok, bad),
  };
  function rec(step: string, args: unknown) {
    evalsDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

function failure(key: string) {
  return evalsDb.fail === key ? new Error(`${key} failed`) : null;
}

/** Evals and runs covering every row shape the tab renders. */
export const evalRows = {
  agent_evals: [
    {
      id: "e1",
      name: "זיהוי סיכון",
      pass_threshold: 7,
      dataset: [{ input: "a" }, { input: "b" }],
    },
    { id: "e2", name: "ריק", pass_threshold: 5, dataset: null },
  ],
  agent_eval_runs: [
    {
      id: "r1",
      status: "completed",
      started_at: "2026-12-10T08:00:00Z",
      passed_cases: 1,
      total_cases: 2,
      avg_score: 6.5,
      results: [
        {
          passed: true,
          score: 9,
          input: "שאלה 1",
          expected: "תשובה",
          actual: "תשובה",
          reasoning: "תואם",
        },
        {
          passed: false,
          score: 4,
          input: "שאלה 2",
          expected: "x",
          actual: "y",
        },
      ],
    },
    {
      id: "r2",
      status: "running",
      started_at: "2026-12-11T09:30:00Z",
      passed_cases: 0,
      total_cases: 3,
      avg_score: null,
      results: null,
    },
  ],
};

// Run times render the same on any machine: dates show in UTC.
const toLocale = Date.prototype.toLocaleString;
Date.prototype.toLocaleString = function (
  this: Date,
  locale?: Intl.LocalesArgument,
  options?: Intl.DateTimeFormatOptions,
) {
  return toLocale.call(this, locale, { timeZone: "UTC", ...options });
} as typeof toLocale;
