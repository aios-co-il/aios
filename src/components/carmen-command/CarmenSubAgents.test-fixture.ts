import { createElement } from "react";
import { vi } from "vitest";

/** Every call the screen makes at the Supabase boundary, in order. */
const subDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: [] as Array<Record<string, unknown>>,
  fail: "" as string,
}));

export { subDb };

vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => subDb.calls.push(["toast", "success", m]),
    error: (m: string) => subDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/components/agents/AgentEditor", () => ({
  AgentEditor: (p: { agent: { id: string }; embedded: boolean }) =>
    createElement(
      "div",
      null,
      `editor:${p.agent.id}:${String(p.embedded)}:${Object.keys(p).sort().join(",")}`,
    ),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));

/** A query chain that records each step and answers per operation. */
function chain(table: string) {
  let op = "select";
  const q = {
    select: (a?: unknown) => rec("select", a ?? null),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    order: (c: string) => rec("order", c),
    insert: (p: unknown) => {
      op = "insert";
      return rec("insert", p);
    },
    single: () => {
      rec("single", null);
      return Promise.resolve(answer({ id: "new-1" }));
    },
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) => Promise.resolve(answer(subDb.rows)).then(ok, bad),
  };
  function rec(step: string, args: unknown) {
    subDb.calls.push([table, step, args]);
    return q;
  }
  function answer(data: unknown) {
    return subDb.fail === op
      ? { data: null, error: new Error(`${op} failed`) }
      : { data, error: null };
  }
  return q;
}

export const subAgentRows = [
  { id: "c", name: "Carmen", is_carmen: false, active: true, engine: "x" },
  { id: "f", name: "סוכנת", is_carmen: true, active: true, engine: "x" },
  {
    id: "a1",
    name: "קופירייטר",
    talent: "מודעות",
    active: true,
    engine: "gem-flash",
  },
  { id: "a2", name: "אנליסט", talent: null, active: false, engine: "gpt5" },
];
