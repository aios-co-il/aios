/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and every call the hook made. */
export const sh: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  sh.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** One seeded case: the rows, the answers and the actions. */
export function makeSharesCase(seed: number): any {
  const r = prng(seed * 7451 + 43);
  return {
    open: r() < 0.85,
    dashName: pickOf(r, ["דשבורד", "Q4 Report", ""]),
    dash: pickOf(r, [
      null,
      { client_id: null, tenant_id: "t-home" },
      { client_id: "c-1", tenant_id: "t-home" },
      { client_id: "c-1", tenant_id: null },
    ]),
    client: pickOf(r, [
      null,
      { website: "https://www.acme.co.il/" },
      { website: null },
    ]),
    shares: pickOf(r, [null, [], [{ id: "s-1", share_token: "acme" }]]),
    sharesError: r() < 0.1,
    user: r() < 0.9,
    insertError: r() < 0.15,
    writeError: pickOf(r, [null, null, null, { code: "23505" }, { code: "x" }]),
    actions: Array.from({ length: pickOf(r, [1, 2, 3]) }, () =>
      pickOf(r, ["create", "toggle-on", "toggle-off", "slug", "delete"]),
    ),
  };
}

/** The answer of one finished query. */
function answer(table: string, ops: Array<any>): any {
  const c = sh.c;
  const op = ops[0]?.[0];
  if (op === "insert") {
    return c.insertError
      ? { data: null, error: { message: "i" } }
      : { data: { id: "s-new" }, error: null };
  }
  if (op === "update" || op === "delete") {
    return { data: null, error: c.writeError };
  }
  if (table === "crm_dashboards") {
    return { data: c.dash, error: null };
  }
  if (table === "clients") {
    return { data: c.client, error: null };
  }
  return c.sharesError
    ? { data: null, error: { message: "s" } }
    : { data: c.shares, error: null };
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
    "single",
    "insert",
    "update",
    "delete",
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
  return { data: { user: sh.c.user ? { id: "u-1" } : null } };
}
