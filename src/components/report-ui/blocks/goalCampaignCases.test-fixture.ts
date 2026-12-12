import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { ReportCampaignGoal } from "@/lib/campaignGoals";
import type { DashboardCurrencies } from "@/lib/dashboardCurrencies";
import {
  mixedCurrencies,
  singleCurrency,
} from "@/lib/dashboardCurrencies.test-fixture";
import type { ReportCampaignRow, ReportScopeData } from "../data/reportData";
import { emptyReportFigures } from "../metrics/reportFigures";
import type { ReportMetricKey } from "../metrics/reportMetricTypes";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** A count that is often 0. */
function count(r: () => number, max: number): number {
  return r() < 0.3 ? 0 : Math.round(r() * max);
}

const METRICS: ReadonlyArray<ReportMetricKey> = [
  "spend",
  "impressions",
  "clicks",
  "ctr",
  "cpc",
  "cpm",
  "leads",
  "cpl",
  "purchases",
  "costPerPurchase",
  "revenue",
  "roas",
  "addToCart",
];

/** A campaign row with seeded figures. */
function campaign(r: () => number, i: number): ReportCampaignRow {
  const channel = pickOf(r, ["facebook", "google_ads"] as const);
  return {
    key: `${channel}:c${i}`,
    name: `c${i}`,
    channel,
    on: pickOf(r, [true, true, false, undefined]) as boolean,
    figures: {
      ...emptyReportFigures(),
      spend: count(r, 3000),
      impressions: count(r, 50000),
      clicks: count(r, 800),
      addToCart: count(r, 20),
      addToCartTracked: r() < 0.5,
      purchases: count(r, 15),
      revenue: count(r, 9000),
      leads: count(r, 40),
    },
  };
}

/** One seeded table: its goal, scope, columns and currencies. */
export function goalCampaignCase(seed: number): {
  goal: ReportCampaignGoal;
  scope: ReportScopeData;
  metrics: Array<ReportMetricKey>;
  currencies: DashboardCurrencies;
  toggle: boolean;
} {
  const r = prng(seed * 4241 + 5);
  const campaigns = Array.from({ length: count(r, 5) }, (_, i) =>
    campaign(r, i),
  );
  const previousCampaigns =
    r() < 0.4
      ? null
      : Array.from({ length: count(r, 5) }, (_, i) => campaign(r, i));
  return {
    goal: pickOf(r, ["ecommerce", "leads", "traffic"] as const),
    scope: {
      figures: emptyReportFigures(),
      previous: null,
      previousCampaigns,
      channels: [],
      daily: [],
      dailyByChannel: [],
      campaigns,
    },
    metrics: METRICS.filter(() => r() < 0.35),
    currencies:
      r() < 0.5 ? singleCurrency(pickOf(r, ["ILS", "USD"])) : mixedCurrencies(),
    toggle: r() < 0.5,
  };
}
