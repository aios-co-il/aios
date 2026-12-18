/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */
import { createElement } from "react";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and everything the selector did. */
export const iv: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  iv.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** One seeded case: the stored visibility, the answers and the clicks. */
export function makeVisibilityCase(seed: number): any {
  const r = prng(seed * 1931 + 23);
  return {
    integrationId: pickOf(r, ["int-1", "int-1", ""]),
    ownerId: pickOf(r, [undefined, null, "owner-1"]),
    stored: pickOf(r, [null, "private", "org", "shared", "weird"]),
    readError: r() < 0.1,
    writeError: r() < 0.2,
    clicks: Array.from({ length: pickOf(r, [0, 1, 2]) }, () =>
      pickOf(r, ["private", "org", "shared", "manage", "close"]),
    ),
  };
}

/** The answer of one finished query. */
function answer(ops: Array<any>): any {
  const c = iv.c;
  if (ops.some((o) => o[0] === "update")) {
    return { data: null, error: c.writeError ? { message: "w" } : null };
  }
  return c.readError
    ? { data: null, error: { message: "r" } }
    : { data: { id: "int-1", connection_visibility: c.stored }, error: null };
}

/** A fake PostgREST builder that records every chained call. */
export function fakeFrom(table: string) {
  const ops: Array<any> = [];
  const b: any = {};
  for (const m of ["select", "eq", "single", "update"]) {
    b[m] = (...args: Array<any>) => {
      ops.push([m, ...args]);
      return b;
    };
  }
  b.then = (res: any, rej: any) => {
    rec("db:" + table, ops);
    return Promise.resolve(answer(ops)).then(res, rej);
  };
  return b;
}

/** A permissions-dialog stand-in that shows its props and can close. */
export function StubPermissions(p: any) {
  return createElement(
    "div",
    { "data-stub": "permissions" },
    JSON.stringify({
      open: p.open,
      id: p.integrationId,
      name: p.integrationName,
      owner: p.integrationOwnerId,
    }),
    createElement("button", {
      "data-act": "close",
      onClick: () => p.onOpenChange(false),
    }),
  );
}
