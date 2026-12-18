/* eslint-disable @typescript-eslint/no-explicit-any -- loose seeded props */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import { moneyFormatters } from "@/lib/dashboardCurrencies";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** Seeded goal metrics of one currency's part. */
function metrics(r: () => number): any {
  return {
    spend: Math.round(r() * 5000),
    impressions: 0,
    clicks: 0,
    addToCart: 0,
    addToCartTracked: false,
    purchases: pickOf(r, [0, 2, 9]),
    revenue: pickOf(r, [0, 120, 8000]),
    leads: pickOf(r, [0, 3, 40]),
  };
}

/** One seeded row of sales and lead cells. */
export function goalResultCase(seed: number): any {
  const r = prng(seed * 1931 + 7);
  const split =
    r() < 0.5
      ? null
      : [
          { currency: "ILS", metrics: metrics(r) },
          { currency: pickOf(r, ["USD", "EUR"]), metrics: metrics(r) },
        ];
  return {
    sales:
      r() < 0.2
        ? null
        : {
            addToCart: Math.floor(r() * 30),
            addToCartTracked: r() < 0.5,
            purchases: Math.floor(r() * 12),
            costPerPurchase: pickOf(r, [null, 0, 37.5]),
            revenue: pickOf(r, [0, 990.4]),
            roas: pickOf(r, [null, 0.4, 1, 3.25]),
          },
    leads:
      r() < 0.2
        ? null
        : { leads: Math.floor(r() * 50), cpl: pickOf(r, [0, 12.3, 250]) },
    withValue: pickOf(r, [undefined, true, false]),
    split,
    leadSplit: r() < 0.5 ? null : split,
    format: {
      ...moneyFormatters(pickOf(r, ["ILS", "USD"])),
      formatNumber: (n: number) => "#" + n,
    },
  };
}
