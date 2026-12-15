import { getRevenueFromData } from "@/lib/adsMetrics";
import { toNumber, type GaRecord } from "./gaRecord";
import type { TrafficSource } from "./trafficSources";

/** One day's figures, as the trend chart and the totals read them. */
export interface GaDayFigures {
  sessions: number;
  users: number;
  pageviews: number;
  conversions: number;
  addToCart: number;
  purchases: number;
  purchaseValue: number;
}

/** A day on the trend chart. */
export type GaDailyPoint = GaDayFigures & {
  date: string;
  displayDate: string;
};

/** The headline totals of the period. */
export type GaTotals = GaDayFigures & {
  newUsers: number;
  avgBounceRate: string;
};

/** The figures of one daily row. */
export function dayFigures(r: GaRecord): GaDayFigures {
  return {
    sessions: toNumber(r.data.sessions),
    users: toNumber(r.data.users),
    pageviews: toNumber(r.data.pageviews),
    conversions: toNumber(
      r.data.conversions ?? r.data.transactions ?? r.data.purchases,
    ),
    addToCart: toNumber(r.data.add_to_cart ?? r.data.add_to_carts),
    purchases: toNumber(
      r.data.purchases ?? r.data.transactions ?? r.data.conversions,
    ),
    purchaseValue: getRevenueFromData(r.data),
  };
}

/** Daily rows as chart points, oldest first. */
export function dailyPoints(
  dailyRecords: Array<GaRecord>,
): Array<GaDailyPoint> {
  return dailyRecords
    .map((r) => ({
      date: r.data.date,
      displayDate: r.data.date
        ? new Date(r.data.date).toLocaleDateString("he-IL", {
            day: "2-digit",
            month: "2-digit",
          })
        : "",
      ...dayFigures(r),
    }))
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
}

/** Sums one field over a list. */
function sum<T>(items: Array<T>, pick: (item: T) => number): number {
  return items.reduce((total, item) => total + pick(item), 0);
}

/** Totals of daily figures (daily rows carry no new users or bounce rate). */
export function totalsFromDaily(days: Array<GaDayFigures>): GaTotals {
  return {
    sessions: sum(days, (d) => d.sessions),
    users: sum(days, (d) => d.users),
    newUsers: 0,
    pageviews: sum(days, (d) => d.pageviews),
    conversions: sum(days, (d) => d.conversions),
    addToCart: sum(days, (d) => d.addToCart),
    purchases: sum(days, (d) => d.purchases),
    purchaseValue: sum(days, (d) => d.purchaseValue),
    avgBounceRate: "0",
  };
}

/** Totals of the per-source figures, for data without daily rows. */
export function totalsFromSources(sources: Array<TrafficSource>): GaTotals {
  return {
    sessions: sum(sources, (s) => s.sessions),
    users: sum(sources, (s) => s.users),
    newUsers: sum(sources, (s) => s.newUsers),
    pageviews: sum(sources, (s) => s.pageviews),
    conversions: sum(sources, (s) => s.conversions),
    addToCart: sum(sources, (s) => s.addToCart),
    purchases: sum(sources, (s) => s.purchases),
    purchaseValue: sum(sources, (s) => s.purchaseValue),
    avgBounceRate:
      sources.length > 0
        ? (sum(sources, (s) => s.bounceRate) / sources.length).toFixed(1)
        : "0",
  };
}
