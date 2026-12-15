/**
 * Fake Supabase for the flow test dialog's characterization test: the
 * automation and its trigger step, CRM leads, the last chat message and the
 * sync-facebook-leads / trigger-automation calls, all recorded in `calls`.
 * Pins the time zone: date ranges start at local midnight.
 */
process.env.TZ = "Asia/Jerusalem";

import { FB_PULL, LEADS, MESSAGES } from "./testFlowData.test-fixture";

export const calls: Array<string> = [];

export interface TestFlowWorld {
  triggerType: string | null;
  autoConfig?: Record<string, unknown> | null;
  step?: { action_type: string; configuration?: unknown } | null;
  leads: "rows" | "none" | "error";
  message?: "group" | "lead" | "none";
  sync?: "ok" | "dataError" | "error";
  trigger: "ok" | "error" | "throw" | "mixed";
  automationError?: boolean;
}

export const world: { current: TestFlowWorld; invokes: number } = {
  current: { triggerType: "lead_created", leads: "rows", trigger: "ok" },
  invokes: 0,
};

function result(table: string) {
  const w = world.current;
  if (table === "automations") {
    return w.automationError
      ? { data: null, error: { message: "no automation" } }
      : {
          data: {
            id: "auto-1",
            trigger_type: w.triggerType,
            configuration: w.autoConfig ?? null,
          },
          error: null,
        };
  }
  if (table === "automation_flow_steps") {
    return { data: w.step ?? null, error: null };
  }
  if (table === "leads") {
    return w.leads === "error"
      ? { data: null, error: { message: "leads down" } }
      : { data: w.leads === "rows" ? LEADS : [], error: null };
  }
  const message =
    w.message && w.message !== "none" ? MESSAGES[w.message] : null;
  return { data: message, error: null };
}

function chain(table: string) {
  const ops: Array<string> = [];
  const proxy: unknown = new Proxy(
    {},
    {
      get(_obj, prop: string) {
        if (prop === "then") {
          return (resolve: (value: unknown) => void) => {
            calls.push(`${table} ${ops.join(".")}`);
            resolve(result(table));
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

function invokeResult(name: string) {
  const w = world.current;
  if (name === "sync-facebook-leads") {
    if (w.sync === "error") {
      return { data: null, error: { message: "sync down" } };
    }
    return w.sync === "dataError"
      ? { data: { error: "token expired" }, error: null }
      : { data: { leads: FB_PULL }, error: null };
  }
  world.invokes += 1;
  const mode =
    w.trigger === "mixed" ? (world.invokes % 2 ? "ok" : "error") : w.trigger;
  if (mode === "throw") {
    throw new Error("network");
  }
  if (mode === "error") {
    return { data: null, error: { message: "step failed" } };
  }
  return {
    data: {
      results: [
        { success: true, step_type: "agent" },
        { success: false, action_type: "send_whatsapp", error: "no line" },
        { success: true, step_type: "delay" },
      ],
    },
    error: null,
  };
}

export const fakeSupabase = {
  from: (table: string) => chain(table),
  functions: {
    invoke: async (name: string, options: { body: unknown }) => {
      calls.push(`invoke ${name} ${JSON.stringify(options.body)}`);
      return invokeResult(name);
    },
  },
};
