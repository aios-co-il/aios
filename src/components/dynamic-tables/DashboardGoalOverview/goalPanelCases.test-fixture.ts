import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { ReportCampaignGoal } from "@/lib/campaignGoals";
import type { CurrencyCode } from "@/lib/currency";
import type { DashboardCurrencies } from "@/lib/dashboardCurrencies";
import { moneyFormatters } from "@/lib/dashboardCurrencies";
import {
  sumMetrics,
  type DashboardAdsPlatform,
  type DashboardGoalRow,
} from "@/lib/dashboardGoalSummary";
import type { goalPanels } from "./goalPanels";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** A small amount that is sometimes 0. */
function amount(r: () => number, max: number): number {
  return r() < 0.25 ? 0 : Math.round(r() * max * 100) / 100;
}

/** One platform's row of one goal with seeded metrics. */
function row(
  r: () => number,
  platform: DashboardAdsPlatform,
  goal: ReportCampaignGoal,
): DashboardGoalRow {
  return {
    key: `${platform}:${goal}`,
    platform,
    goal,
    metrics: {
      spend: amount(r, 5000),
      impressions: amount(r, 90000),
      clicks: Math.round(amount(r, 900)),
      addToCart: Math.round(amount(r, 40)),
      addToCartTracked: r() < 0.5,
      purchases: Math.round(amount(r, 30)),
      revenue: amount(r, 20000),
      leads: Math.round(amount(r, 60)),
    },
  };
}

/** The seeded input of one goalPanels call. */
export function goalPanelCase(seed: number): Parameters<typeof goalPanels>[0] {
  const r = prng(seed * 6007 + 11);
  const rows: Array<DashboardGoalRow> = [];
  for (const goal of ["ecommerce", "leads", "traffic"] as const) {
    for (const platform of ["facebook_insights", "google_ads"] as const) {
      if (r() < 0.45) {
        rows.push(row(r, platform, goal));
      }
    }
  }
  /** The goal's rows added up. */
  function of(goal: ReportCampaignGoal) {
    return sumMetrics(rows.filter((x) => x.goal === goal));
  }
  const all = sumMetrics(rows);
  const codes: Array<CurrencyCode> = ["ILS", "USD", "EUR"];
  const byChannel = {
    facebook: pickOf(r, codes),
    google_ads: pickOf(r, codes),
  };
  const currencies: DashboardCurrencies = {
    primary: pickOf(r, codes),
    byChannel,
    mixed: byChannel.facebook !== byChannel.google_ads,
  };
  const roas = pickOf(r, [null, 0, 1.234, 3.5]);
  return {
    summary: {
      rows,
      goals: {
        ecommerce: of("ecommerce"),
        leads: of("leads"),
        traffic: of("traffic"),
      },
      total: {
        spend: all.spend,
        impressions: all.impressions,
        clicks: all.clicks,
      },
      hasEcommerce: rows.some((x) => x.goal === "ecommerce"),
      hasLeads: rows.some((x) => x.goal === "leads"),
    },
    sales: {
      purchases: Math.round(amount(r, 30)),
      revenue: amount(r, 20000),
      addToCart: Math.round(amount(r, 40)),
      roas,
      costPerPurchase: pickOf(r, [null, 12.5]),
    },
    leads: { leads: Math.round(amount(r, 60)), cpl: amount(r, 90) },
    platformLabel: (p) => ({
      name: p === "google_ads" ? "Google" : "Meta",
      color: "",
      icon: null,
    }),
    format: {
      ...moneyFormatters(currencies.primary),
      formatNumber: (n: number) => "n" + n,
    },
    currencies,
    hasStore: r() < 0.5,
  };
}
