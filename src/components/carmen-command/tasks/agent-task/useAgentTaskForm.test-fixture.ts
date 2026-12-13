import { vi } from "vitest";

/** The stored task and agents the form reads, and every read it made. */
const formDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  task: null as Record<string, unknown> | null,
  agents: [] as Array<Record<string, unknown>>,
}));

export { formDb };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));

/** A query chain that records each step and answers per table. */
function chain(table: string) {
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    order: (c: string) => rec("order", c),
    maybeSingle: () => Promise.resolve({ data: formDb.task, error: null }),
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) => Promise.resolve({ data: formDb.agents, error: null }).then(ok, bad),
  };
  function rec(step: string, args: unknown) {
    formDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

/** Stored tasks covering every schedule shape and field default. */
export const storedTasks: Array<Record<string, unknown>> = [
  {
    title: "יומי",
    description: "תיאור",
    schedule_type: "daily",
    cron_expression: null,
    agent_id: "a2",
    engine_model: "gpt5",
    task_mode: "sales",
    enabled: false,
  },
  {
    title: "שבועי",
    schedule_type: "weekly",
    cron_expression: "",
    task_mode: "weird",
  },
  {
    title: "חוזר",
    schedule_type: "recurring",
    cron_expression: "30 7 * * 1-5",
    enabled: true,
  },
  {
    title: null,
    description: null,
    schedule_type: "once",
    scheduled_at: "2026-12-20T10:30:00Z",
  },
  { title: "עכשיו", schedule_type: null, agent_id: null },
  {
    title: "חוזר שבור",
    schedule_type: "recurring",
    cron_expression: "bad cron",
  },
];

export const agentSets = [
  [
    { id: "a1", name: "סוכן", engine: null },
    { id: "c1", name: "Carmen", engine: "gem-flash" },
  ],
  [{ id: "a1", name: "סוכן", engine: null }],
];
