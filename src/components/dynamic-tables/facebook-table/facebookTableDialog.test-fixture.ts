/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and edge function answers */
import { prng } from "../category-sync/categorySyncCases.test-fixture";

/** The current seeded case and everything the dialog did. */
export const fb: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  fb.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** Picks one item with the generator. */
function pick<T>(r: () => number, items: Array<T>): T {
  return items[Math.floor(r() * items.length)];
}

/** A seeded Facebook connection row. */
function integration(r: () => number, i: number) {
  return {
    id: `int-${i}`,
    _isOwn: r() < 0.5,
    connection_visibility: pick(r, [null, "org", "shared", "private"]),
    settings: r() < 0.8 ? { page_name: `Page ${i}` } : null,
  };
}

/** The validation answer of get-facebook-ad-accounts. */
function validation(r: () => number) {
  const account = {
    id: pick(r, ["act_123", undefined]),
    name: "Bilbi Ads",
    account_status: pick(r, [1, 2, undefined]),
    currency: pick(r, ["USD", undefined]),
    business_name: pick(r, [null, "BM One"]),
  };
  return pick(r, [
    { error: { message: "token expired" } },
    { data: { error: "bad", message: pick(r, ["no access", undefined]) } },
    { data: {} },
    { data: { ad_account: account } },
    { data: { ad_accounts: [account] } },
    { data: { ad_account: account } },
  ]);
}

/** Builds one seeded dialog flow. */
export function makeFbCase(seed: number) {
  const r = prng(seed * 7919);
  const agencies = Array.from({ length: Math.floor(r() * 3) }, (_, i) => ({
    id: `ag-${i}`,
    name: `Agency ${i}`,
  }));
  return {
    loading: r() < 0.08,
    integrations: Array.from({ length: pick(r, [0, 1, 1, 2, 3]) }, (_, i) =>
      integration(r, i),
    ),
    agencies,
    clients: [
      { id: "cl-1", name: "Dentiq" },
      { id: "cl-2", name: "YTS" },
      { id: "cl-3", name: null },
    ],
    assigned: pick(r, [undefined, undefined, ["cl-2"], []]),
    tableName: pick(r, ["", "דוח Test 1", "דוח Test 1", "Q4 sales", "  "]),
    adInput: pick(r, ["", "abc", "act_123", "456", " ACT_789 "]),
    pickSecondIntegration: r() < 0.5,
    validation: validation(r),
    category: pick(r, ["", "  ", "Cat A"]),
    pickDateRange: r() < 0.5,
    pickAgency: r() < 0.6,
    clientSearch: pick(r, ["", "den", "zz"]),
    pickClient: r() < 0.6,
    forceSubmit: r() < 0.5,
    createError: r() < 0.2,
    syncThrows: r() < 0.3,
    cancelAtEnd: r() < 0.2,
  };
}

/** The fake functions.invoke for the dialogs. */
export async function fakeFbInvoke(name: string, opts: any) {
  rec("invoke:" + name, opts);
  if (name === "get-facebook-ad-accounts") {
    return { data: null, error: null, ...fb.c.validation };
  }
  if (name === "crm-tables") {
    return fb.c.createError
      ? { data: null, error: new Error("create failed") }
      : { data: { id: "tbl-1", slug: "slug-1" }, error: null };
  }
  if (fb.c.syncThrows) {
    throw new Error("sync failed");
  }
  return { data: {}, error: null };
}
