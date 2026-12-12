/**
 * Fake Supabase for the run history panel's characterization test: the
 * automation_logs read and the trigger-automation re-runs, all recorded in
 * `calls` with the toasts.
 */
import { LOG_SETS, type LogSet } from "./executionHistoryLogs.test-fixture";

export const calls: Array<string> = [];

export interface HistoryWorld {
  logs: LogSet | "error";
  invoke: "ok" | "error" | "throw" | "mixed";
}

export const world: { current: HistoryWorld; invokes: number } = {
  current: { logs: "full", invoke: "ok" },
  invokes: 0,
};

function chain(table: string) {
  const ops: Array<string> = [];
  const proxy: unknown = new Proxy(
    {},
    {
      get(_obj, prop: string) {
        if (prop === "then") {
          return (resolve: (value: unknown) => void) => {
            calls.push(`${table} ${ops.join(".")}`);
            const logs = world.current.logs;
            resolve(
              logs === "error"
                ? { data: null, error: { message: "logs down" } }
                : { data: LOG_SETS[logs], error: null },
            );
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

async function invoke(name: string, options: { body: unknown }) {
  calls.push(`invoke ${name} ${JSON.stringify(options.body)}`);
  world.invokes += 1;
  const mode = world.current.invoke;
  const pick = mode === "mixed" ? (world.invokes % 2 ? "ok" : "error") : mode;
  if (pick === "throw") {
    throw new Error("network");
  }
  return pick === "error"
    ? { data: null, error: { message: "step failed" } }
    : { data: { ok: true }, error: null };
}

export const fakeSupabase = {
  from: (table: string) => chain(table),
  functions: { invoke },
};
