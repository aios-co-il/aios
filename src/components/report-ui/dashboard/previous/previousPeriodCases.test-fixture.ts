/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and every call the hooks made. */
export const pp: { c: any; log: Array<string> } = { c: null, log: [] };

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

const TYPES = [
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
  "google_analytics",
  "tiktok",
  "manual",
];

/** One seeded set of hook options and answers. */
export function makePreviousCase(seed: number): any {
  const r = prng(seed * 8429 + 37);
  const tables = Array.from({ length: pickOf(r, [0, 1, 2, 2, 3]) }, (_, i) => ({
    id: "tbl-" + i,
    name: "T" + i,
    integration_type: pickOf(r, TYPES),
  }));
  return {
    tables,
    dateFilter: pickOf(r, [
      "all",
      "today",
      "last_7_days",
      "last_month",
      "yesterday",
      "last_7_days",
      "last_30_days",
      "this_month",
      "last_month",
      "custom",
    ]),
    customFrom: pickOf(r, ["", "2026-11-01", "2026-11-01"]),
    customTo: pickOf(r, ["", "2026-11-15", "2026-11-15"]),
    clientId: pickOf(r, [null, undefined, "c-1"]),
    hasWooCommerce: r() < 0.5,
    enabled: r() < 0.92,
    recordsError: r() < 0.1,
    wooError: r() < 0.1,
    rows: Array.from({ length: pickOf(r, [0, 1, 3]) }, (_, i) => ({
      id: "r" + i,
      data: {
        campaign_name: "c" + i,
        spend: Math.floor(r() * 500),
        impressions: Math.floor(r() * 9000),
        clicks: Math.floor(r() * 300),
        leads: Math.floor(r() * 20),
        purchases: Math.floor(r() * 5),
        revenue: Math.floor(r() * 4000),
      },
    })),
    woo: { revenue: Math.floor(r() * 9000), orders: Math.floor(r() * 40) },
  };
}

/** The fake functions.invoke for crm-records. */
export async function fakeInvoke(path: string, opts: any) {
  pp.log.push("invoke " + path + " " + opts.method);
  if (pp.c.recordsError) {
    return { data: null, error: { message: "denied" } };
  }
  return { data: pp.c.rows, error: null };
}

/** The fake WooCommerce summary fetch. */
export async function fakeWoo(clientId: string, range: unknown) {
  pp.log.push("woo " + JSON.stringify([clientId, range]));
  if (pp.c.wooError) {
    throw new Error("woo");
  }
  return pp.c.woo;
}
