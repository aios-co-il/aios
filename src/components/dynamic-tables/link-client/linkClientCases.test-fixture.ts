/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and everything the dialog did. */
export const lc: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  lc.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

const OWN = [
  { id: "c1", name: "Beta", agency_id: null, agencies: null },
  { id: "c2", name: "אלפא", agency_id: "a1", agencies: { name: "סוכנות" } },
  { id: "c3", name: "beta two", agency_id: "a1", agencies: { name: "סוכנות" } },
];
const SHARED = [
  // Same id as an own client: the own row must win.
  { id: "c2", name: "אלפא", agency_id: "a1", agencies: { name: "כפולה" } },
  { id: "s1", name: "Shared", agency_id: "a9", agencies: { name: "שותפה" } },
  { id: "s2", name: "", agency_id: "a9", agencies: null },
];

/** One seeded case: the rows, the answers and what the flow does. */
export function makeLinkCase(seed: number): any {
  const r = prng(seed * 3373 + 17);
  return {
    tenantId: pickOf(r, ["t-1", "t-1", ""]),
    currentClientId: pickOf(r, [null, "c1", "gone"]),
    controlled: r() < 0.7,
    own: OWN.filter(() => r() < 0.75),
    ownError: r() < 0.08,
    access: pickOf(r, [null, [], [{ agency_id: "a9" }, { agency_id: null }]]),
    shared: pickOf(r, [null, SHARED]),
    invoke: pickOf(r, ["ok", "ok", "ok", "ctx", "ctx-none", "ctx-throws"]),
    search: pickOf(r, [null, "", "beta", "ALP", "zz"]),
    pick: pickOf(r, [null, 0, 1, 3]),
    end: pickOf(r, ["link", "link", "unlink", "cancel", null]),
  };
}

/** The answer of one finished query. */
function answer(table: string, ops: Array<any>): any {
  const c = lc.c;
  if (table === "agency_tenant_access") {
    return { data: c.access, error: null };
  }
  if (ops.some((o) => o[0] === "in")) {
    return { data: c.shared, error: null };
  }
  return c.ownError
    ? { data: null, error: { message: "own" } }
    : { data: c.own, error: null };
}

/** A fake PostgREST builder that records every chained call. */
export function fakeFrom(table: string) {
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
    return Promise.resolve(answer(table, ops)).then(res, rej);
  };
  return b;
}

/** The fake functions.invoke. */
export async function fakeInvoke(name: string, opts: unknown) {
  rec("invoke " + name, opts);
  const kind = lc.c.invoke;
  if (kind === "ok") {
    return { data: {}, error: null };
  }
  const context =
    kind === "ctx"
      ? { json: async () => ({ error: "אין הרשאה" }) }
      : kind === "ctx-none"
        ? { json: async () => ({}) }
        : { json: async () => Promise.reject(new Error("x")) };
  return { data: null, error: { message: "generic", context } };
}
