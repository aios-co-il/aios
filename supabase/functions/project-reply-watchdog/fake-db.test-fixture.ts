/** A query-builder fake: each table answers from a queue of results and records its filters. */
import type { DbClient } from "../_shared/supabase-clients.ts";

export type Call = { table: string; steps: Array<[string, Array<unknown>]> };
type Result = {
  data?: unknown;
  error?: { message: string } | null;
  count?: number;
};

/** A fake client; results[table] are returned in order, one per query. */
export function fakeDb(results: Record<string, Array<Result>>) {
  const calls: Array<Call> = [];
  const client = {
    from(table: string) {
      const call: Call = { table, steps: [] };
      calls.push(call);
      function next(): Result {
        return results[table]?.shift() ?? { data: null, error: null };
      }
      const chain: Record<string, unknown> = {
        then: (ok: (r: Result) => unknown, bad: (e: unknown) => unknown) =>
          Promise.resolve({ error: null, ...next() }).then(ok, bad),
        maybeSingle: () => Promise.resolve({ error: null, ...next() }),
      };
      for (const step of [
        "select",
        "update",
        "eq",
        "neq",
        "in",
        "is",
        "not",
        "or",
        "lt",
        "gt",
        "order",
        "limit",
      ]) {
        chain[step] = (...args: Array<unknown>) => {
          call.steps.push([step, args]);
          return chain;
        };
      }
      return chain;
    },
  };
  return { sb: client as unknown as DbClient, calls };
}

/** True when the call filtered on tenant_id = tenant. */
export function scopedTo(call: Call, tenant: string): boolean {
  return call.steps.some(
    ([step, args]) =>
      step === "eq" && args[0] === "tenant_id" && args[1] === tenant,
  );
}
