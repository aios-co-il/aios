/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and everything the forms did. */
export const pd: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  pd.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** One seeded case: the tenant, the rows and what the flow does. */
export function makeProductCase(seed: number): any {
  const r = prng(seed * 104729 + 7);
  return {
    tenantId: pickOf(r, ["t-1", "t-1", null]),
    user: r() < 0.85,
    membership: pickOf(r, [{ tenant_id: "t-2" }, { tenant_id: "t-1" }, null]),
    agencies: pickOf(r, [
      [],
      [
        { id: "ag-1", name: "סוכנות 1" },
        { id: "ag-2", name: "סוכנות 2" },
      ],
    ]),
    agenciesError: r() < 0.1,
    writeError: r() < 0.2,
    product: {
      id: "p-" + Math.floor(r() * 3),
      name: pickOf(r, ["מוצר", "Pack"]),
      description: pickOf(r, [null, "תיאור"]),
      price: pickOf(r, [0, 99.5, 1200]),
      active: r() < 0.6,
      agency_id: pickOf(r, [undefined, null, "ag-2"]),
    },
    name: pickOf(r, [null, "", "חדש", "חדש"]),
    price: pickOf(r, [null, "", "12.5", "12.5", "7"]),
    description: pickOf(r, [null, "", "טקסט"]),
    agencyPick: pickOf(r, [null, 0, 1, 2]),
    toggle: r() < 0.4,
    end: pickOf(r, ["submit", "submit", "cancel", null]),
    again: r() < 0.3,
  };
}

/** The answer of one finished query. */
function answer(table: string, ops: Array<any>): any {
  const c = pd.c;
  const write = ops.some((o) => o[0] === "insert" || o[0] === "update");
  if (write) {
    return { data: null, error: c.writeError ? { message: "w" } : null };
  }
  if (table === "agencies") {
    return c.agenciesError
      ? { data: null, error: { message: "ag" } }
      : { data: c.agencies, error: null };
  }
  return { data: c.membership, error: null };
}

/** A fake PostgREST builder that records every chained call. */
export function fakeFrom(table: string) {
  const ops: Array<any> = [];
  const b: any = {};
  for (const m of [
    "select",
    "eq",
    "order",
    "maybeSingle",
    "insert",
    "update",
  ]) {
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

/** The fake auth.getUser. */
export async function fakeGetUser() {
  rec("auth.getUser");
  return { data: { user: pd.c.user ? { id: "user-1" } : null } };
}
