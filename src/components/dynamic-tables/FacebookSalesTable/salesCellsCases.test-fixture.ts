import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { FacebookReportCampaign } from "../facebookReportCampaigns";
import type { SalesColumns } from "./salesColumns";

/** The props of one SalesCells rendering. */
export interface SalesCellsCase {
  campaigns: Array<FacebookReportCampaign>;
  previous: Array<FacebookReportCampaign> | null | undefined;
  columns: SalesColumns;
  result: { count: number | null; label: string | null };
  currency: string;
  isTotal: boolean;
}

/** One of the given values. */
function pick<T>(r: () => number, values: Array<T>): T {
  return values[Math.floor(r() * values.length)];
}

/** A count that is often 0 and sometimes fractional. */
function amount(r: () => number, scale: number): number {
  const roll = r();
  if (roll < 0.25) {
    return 0;
  }
  return roll < 0.4
    ? Math.round(r() * scale * 100) / 100
    : Math.floor(r() * scale);
}

/** A campaign row with seeded figures. */
function campaign(r: () => number, i: number): FacebookReportCampaign {
  return {
    name: `c${i}`,
    impressions: amount(r, 90000),
    clicks: amount(r, 3000),
    leads: amount(r, 80),
    spend: amount(r, 9000),
    purchases: amount(r, 40),
    purchase_value: amount(r, 60000),
    add_to_cart: amount(r, 120),
    conversations: amount(r, 30),
    result: { count: 0, label: null },
    followers: { count: 0 },
    off: r() < 0.2,
  } as unknown as FacebookReportCampaign;
}

/** Some rows, maybe none. */
function rows(r: () => number): Array<FacebookReportCampaign> {
  const count = Math.floor(r() * 4);
  return Array.from({ length: count }, (_, i) => campaign(r, i));
}

/** Builds the case for one seed. */
export function salesCellsCase(seed: number): SalesCellsCase {
  const r = prng(seed);
  const campaigns = rows(r);
  return {
    campaigns,
    previous:
      pick(r, [undefined, null, "rows"]) === "rows"
        ? rows(r)
        : pick(r, [undefined, null]),
    columns: {
      value: r() < 0.5,
      leads: r() < 0.5,
      conversations: r() < 0.5,
      results: r() < 0.5,
      resultsLabel: "תוצאות",
      resultLabelInCell: r() < 0.5,
    },
    result: {
      count: pick(r, [null, 0, 3, 17.5, 240]),
      label: pick(r, [null, "", "רכישות", "לידים"]),
    },
    currency: pick(r, ["₪", "$", ""]),
    isTotal: r() < 0.3,
  };
}
