/** A fake supabase client for the signed-signature review: logs each chain and answers when awaited. */
import { out, state } from "./reviewWorld.test-fixture";

function answer(table: string, ops: Array<string>) {
  const w = state.world;
  if (ops.some((op) => op.startsWith("update"))) {
    return {
      data: null,
      error: w.updateError ? new Error("update denied") : null,
    };
  }
  if (ops.includes("maybeSingle")) {
    return w.linkedError
      ? { data: null, error: new Error("lookup down") }
      : { data: w.linkedRow, error: null };
  }
  if (table === "leads") {
    return w.leadsError
      ? { data: null, error: new Error("leads down") }
      : { data: w.leads, error: null };
  }
  return w.clientsError
    ? { data: null, error: new Error("clients down") }
    : { data: w.clients, error: null };
}

/** One query chain on `table`. */
export function fakeFrom(table: string) {
  const ops: Array<string> = [];
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "eq", "is", "or", "ilike", "limit", "update"]) {
    chain[name] = (...args: Array<unknown>) => {
      ops.push(`${name}(${args.map((a) => JSON.stringify(a)).join(",")})`);
      return chain;
    };
  }
  function settle() {
    out.log.push(`db ${table} ${ops.join(" ")}`);
    const value = answer(table, ops);
    if (state.world.holdUpdate && ops.some((op) => op.startsWith("update"))) {
      return new Promise((resolve) => out.held.push(() => resolve(value)));
    }
    return Promise.resolve(value);
  }
  chain.maybeSingle = () => {
    ops.push("maybeSingle");
    return settle();
  };
  chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
    settle().then(ok, bad);
  return chain;
}
