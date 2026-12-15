/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */

/** The current scenario and the calls recorded per channel. */
export const fx: { S: any; log: Record<string, Array<string>> } = {
  S: null,
  log: {},
};
const distinct = new Set<string>();

/** Records one call on a channel. */
export function rec(ch: string, v: unknown) {
  (fx.log[ch] ||= []).push(JSON.stringify(v ?? null));
}

/** Records a call only the first time these exact arguments appear. */
export function recDistinct(ch: string, v: unknown) {
  const k = ch + JSON.stringify(v);
  if (!distinct.has(k)) {
    distinct.add(k);
    rec(ch, v);
  }
}

/** Starts a fresh recording. */
export function resetLog() {
  fx.log = {};
  distinct.clear();
}

/** Deep-copies fixture data so each read gets fresh objects. */
export function clone(x: any) {
  return x === undefined ? undefined : JSON.parse(JSON.stringify(x));
}

/** Answers a recorded query from the current scenario. */
function respond(table: string, ops: Array<any>) {
  /** The value of an eq filter on a column. */
  function eq(k: string) {
    return ops.find((o) => o[0] === "eq" && o[1] === k)?.[2];
  }
  const S = fx.S;
  if (table === "clients" && eq("tenant_id")) {
    return S.ownError
      ? { data: null, error: { message: "own" } }
      : { data: clone(S.own), error: null };
  }
  if (table === "agency_tenant_access") {
    const data = S.sharedAgencies.map((a: string) => ({ agency_id: a }));
    return { data, error: null };
  }
  if (table === "clients") {
    const ids = ops.find((o) => o[0] === "in")[2];
    const rows = S.sharedClients.filter((c: any) => ids.includes(c.agency_id));
    return { data: clone(rows), error: null };
  }
  if (table === "ahrefs_reports") {
    return { data: clone(S.reports[eq("client_id")] || []), error: null };
  }
  return { data: [], error: null };
}

/** A fake PostgREST query builder that records its calls when awaited. */
export function builder(table: string) {
  const ops: Array<any> = [];
  const b: any = {};
  for (const m of ["select", "eq", "in", "order"]) {
    b[m] = (...args: Array<any>) => {
      ops.push([m, ...args]);
      return b;
    };
  }
  b.then = (res: any, rej: any) => {
    rec("db:" + table, ops);
    return Promise.resolve(respond(table, ops)).then(res, rej);
  };
  return b;
}
