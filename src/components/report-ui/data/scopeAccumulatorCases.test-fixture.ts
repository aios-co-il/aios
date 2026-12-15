import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { GoalAdsRow } from "./scopeAccumulator";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** A seeded number field: missing, text, or a number. */
function num(r: () => number, max: number): unknown {
  return pickOf(r, [
    undefined,
    "",
    String(Math.floor(r() * max)),
    Math.floor(r() * max),
    0,
  ]);
}

/** One seeded list of campaign-level ads rows. */
export function scopeRowsCase(seed: number): Array<GoalAdsRow> {
  const r = prng(seed * 5779 + 37);
  return Array.from({ length: Math.floor(r() * 12) }, () => {
    const data: Record<string, unknown> = {
      date: pickOf(r, [
        undefined,
        "",
        "2026-12-01",
        "2026-12-02",
        "2026-11-30",
      ]),
      campaign_id: pickOf(r, ["c1", "c2", undefined]),
      campaign_name: pickOf(r, ["Leads", "Shop", "", undefined]),
      spend: num(r, 500),
      amount_spent: num(r, 500),
      cost: num(r, 300),
      impressions: num(r, 9000),
      clicks: num(r, 200),
      leads: num(r, 8),
      purchases: num(r, 4),
      purchase_value: num(r, 900),
      revenue: num(r, 900),
      conversions: num(r, 5),
      conversion_value: num(r, 700),
    };
    if (r() < 0.5) {
      data.add_to_cart = num(r, 10);
    }
    return {
      tableId: pickOf(r, ["t1", "t2"]),
      data,
      goal: pickOf(r, ["ecommerce", "leads", "traffic"] as const),
      channel: pickOf(r, ["facebook", "google_ads"] as const),
      off: r() < 0.3,
    };
  });
}
