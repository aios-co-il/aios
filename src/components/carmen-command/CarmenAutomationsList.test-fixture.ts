import { vi } from "vitest";

/** Every call the list makes at its boundaries, and the rows it reads. */
const autoDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: {} as Record<string, unknown>,
  fail: "" as string,
}));

export { autoDb };

vi.mock("sonner", () => ({
  toast: {
    success: (m: string, o?: unknown) => autoDb.calls.push(["toast", m, o]),
    error: (m: string, o?: unknown) => autoDb.calls.push(["toast!", m, o]),
  },
}));
vi.mock("@/components/automations/FlowEditor", () => ({
  default: (p: { automationId?: string; flowId?: string }) =>
    `flow editor ${JSON.stringify(p)}`,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));

/** A chain that records each step; `fail` names the "table.op" that errors. */
function chain(table: string) {
  let op = "select";
  const answer = () => {
    const failed = autoDb.fail === `${table}.${op}`;
    const data =
      op === "insert"
        ? { id: "new-auto" }
        : op === "update"
          ? null
          : autoDb.rows[table];
    return Promise.resolve({
      data: failed ? null : data,
      error: failed ? { message: `${table} ${op} failed` } : null,
    });
  };
  const q = {
    select: (a?: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    in: (c: string, v: unknown) => rec("in", [c, v]),
    order: (c: string, o: unknown) => rec("order", [c, o]),
    single: () => rec("single", null),
    update: (v: unknown) => ((op = "update"), rec("update", v)),
    insert: (v: unknown) => ((op = "insert"), rec("insert", v)),
    then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
      answer().then(ok, bad),
  };
  function rec(step: string, args: unknown) {
    autoDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

const auto = (id: string, extra: Record<string, unknown>) => ({
  id,
  name: `אוטומציה ${id}`,
  description: null,
  active: true,
  trigger_type: "lead_created",
  configuration: {},
  created_at: "2026-12-01T00:00:00Z",
  ...extra,
});

/** Rows covering every way an automation counts as Carmen's. */
export const autoRows = {
  automations: [
    auto("a1", {
      trigger_type: "carmen_whatsapp_session",
      description: "תיאור",
    }),
    auto("a2", {
      trigger_type: "whatsapp_message_received",
      active: false,
      configuration: { carmen_session_mode: true, trigger_keyword: "ישן" },
    }),
    auto("a3", { active: null }),
    auto("a4", {}),
  ],
  automation_flow_steps: [
    {
      automation_id: "a1",
      step_type: "trigger",
      configuration: {
        trigger_keywords: ["כרמן", "היי"],
        carmen_integration_id: "int-1",
      },
    },
    {
      automation_id: "a1",
      step_type: "action",
      configuration: {
        trigger_keywords: ["לא"],
        carmen_integration_id: "int-2",
      },
    },
    {
      automation_id: "a3",
      step_type: "action",
      configuration: {
        trigger_keyword: "שלום",
        carmen_integration_id: "missing-integration",
      },
    },
  ],
  tenant_integrations: [
    {
      id: "int-1",
      integration_type: "manus_wa",
      display_name: "הקו של דוד",
      instance_id: null,
      settings: {},
    },
    {
      id: "int-2",
      integration_type: "green_api",
      display_name: null,
      instance_id: "77",
      settings: {},
    },
  ],
};
