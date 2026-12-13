/**
 * Fake Supabase for the flow editor's characterization test: the automation
 * row, its flow steps and the save/toggle writes, all recorded in `log`.
 */
import { FLOW_STEPS } from "./flowEditorSteps.test-fixture";

export const log: Array<string> = [];

export interface FlowEditorWorld {
  tenantId: string | null;
  owner: string;
  automation: "row" | "none" | "error";
  steps: "none" | "full" | "error";
  fail?: "update" | "delete" | "insert" | "toggle" | "toggleEmpty";
}

export const world: { current: FlowEditorWorld } = {
  current: { tenantId: "t-1", owner: "t-1", automation: "row", steps: "full" },
};

function automationRead() {
  const w = world.current;
  if (w.automation === "error") {
    return { data: null, error: { message: "automation down" } };
  }
  return w.automation === "none"
    ? { data: null, error: null }
    : {
        data: { id: "a-1", name: "זרימה", active: false, tenant_id: w.owner },
        error: null,
      };
}

function fail(message: string) {
  return { data: null, error: { message } };
}

function result(table: string, ops: Array<string>) {
  const w = world.current;
  const op = ops[0]?.split("(")[0];
  if (table === "automations" && op === "select") {
    return automationRead();
  }
  if (table === "automations") {
    const toggle = ops[0].includes('"active"') && !ops[0].includes('"name"');
    if (toggle && w.fail === "toggle") {
      return fail("toggle down");
    }
    if (toggle && w.fail === "toggleEmpty") {
      return { data: null, error: null };
    }
    if (!toggle && w.fail === "update") {
      return fail("update down");
    }
    return { data: { id: "a-1" }, error: null };
  }
  if (op === "select") {
    if (w.steps === "error") {
      return fail("steps down");
    }
    return { data: w.steps === "full" ? FLOW_STEPS : [], error: null };
  }
  if (op === "delete" && w.fail === "delete") {
    return fail("delete down");
  }
  if (op === "insert" && w.fail === "insert") {
    return fail("insert down");
  }
  return { data: null, error: null };
}

function chain(table: string) {
  const ops: Array<string> = [];
  const proxy: unknown = new Proxy(
    {},
    {
      get(_obj, prop: string) {
        if (prop === "then") {
          return (resolve: (value: unknown) => void) => {
            log.push(`db ${table} ${ops.join(".")}`);
            resolve(result(table, ops));
          };
        }
        return (...args: Array<unknown>) => {
          ops.push(`${prop}(${JSON.stringify(args)})`);
          return proxy;
        };
      },
    },
  );
  return proxy;
}

export const fakeSupabase = { from: (table: string) => chain(table) };
