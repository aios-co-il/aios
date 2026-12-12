import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import { emptyReportFigures, type ReportFigures } from "./reportFigures";

/** One of the given values. */
function pick<T>(r: () => number, values: Array<T>): T {
  return values[Math.floor(r() * values.length)];
}

/** Seeded report figures, with or without a store and Analytics. */
export function salesFiguresCase(seed: number): ReportFigures {
  const r = prng(seed);
  const n = (values: Array<number>) => pick(r, values);
  const store =
    r() < 0.5
      ? {
          source: pick(r, ["WooCommerce", "Analytics", "Shopify"]),
          purchases: n([0, 0, 3, 40]),
          revenue: n([0, 0, 900, 12500.5]),
          spend: n([0, 0, 400, 3000]),
        }
      : null;
  return {
    ...emptyReportFigures(),
    spend: n([0, 0, 250, 4000]),
    purchases: n([0, 0, 2, 30]),
    revenue: n([0, 0, 750, 9000]),
    addToCart: n([0, 0, 5, 80]),
    addToCartTracked: r() < 0.5,
    store: store as ReportFigures["store"],
    analytics:
      r() < 0.5
        ? {
            sessions: n([0, 120]),
            revenue: n([0, 0, 600]),
            purchases: n([0, 4]),
            addToCart: n([0, 0, 9]),
          }
        : null,
  };
}
