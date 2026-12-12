/* eslint-disable @typescript-eslint/no-explicit-any -- loose report scopes */
import { createElement } from "react";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import { emptyReportFigures } from "../../metrics/reportFigures";
import { REPORT_METRIC_KEYS } from "../../metrics/reportMetricTypes";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** Seeded figures, sometimes with a store and Analytics. */
function figures(r: () => number): any {
  /** A whole number below `max`. */
  function n(max: number) {
    return Math.floor(r() * max);
  }
  return {
    ...emptyReportFigures(),
    spend: n(900),
    impressions: n(20000),
    clicks: n(400),
    addToCart: n(30),
    addToCartTracked: r() < 0.5,
    purchases: n(12),
    revenue: n(5000),
    leads: n(25),
    store:
      r() < 0.3
        ? {
            purchases: n(9),
            revenue: n(4000),
            addToCart: n(20),
            source: pickOf(r, ["WooCommerce", "Analytics"]),
            spend: n(700),
          }
        : null,
    analytics:
      r() < 0.4
        ? {
            sessions: n(900),
            revenue: n(3000),
            purchases: n(7),
            addToCart: n(9),
          }
        : null,
  };
}

const DATES = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-05"];

/** Seeded days. */
function days(r: () => number): Array<any> {
  return DATES.filter(() => r() < 0.7).map((date) => ({
    date,
    figures: figures(r),
  }));
}

/** One seeded chart input. */
export function makeTrendCase(seed: number): any {
  const r = prng(seed * 9133 + 41);
  const channels = (["facebook", "google_ads"] as const).filter(
    () => r() < 0.7,
  );
  const fb = pickOf(r, ["ILS", "ILS", "USD"]);
  const ga = pickOf(r, ["ILS", "USD", "EUR"]);
  return {
    metric: pickOf(r, REPORT_METRIC_KEYS),
    compare: pickOf(r, [undefined, ...REPORT_METRIC_KEYS]),
    currencies: {
      primary: pickOf(r, ["ILS", "USD"]),
      byChannel: { facebook: fb, google_ads: ga },
      mixed: fb !== ga,
    },
    scope: {
      figures: figures(r),
      previous: null,
      previousCampaigns: null,
      campaigns: [],
      channels: channels.map((channel) => ({ channel, figures: figures(r) })),
      daily: days(r),
      dailyByChannel: channels.map((channel) => ({ channel, daily: days(r) })),
    },
  };
}

/** A ReportTrendChart stand-in that prints its props and formatters. */
export function StubTrendChart(p: any) {
  const samples = [0, 1.234, 56.7, 12345];
  return createElement(
    "pre",
    null,
    JSON.stringify({
      ...p,
      icon: typeof p.icon,
      format: samples.map((v) => p.format(v)),
      axisFormat: p.axisFormat ? samples.map((v) => p.axisFormat(v)) : null,
      compare: p.compare
        ? {
            ...p.compare,
            format: p.compare.format
              ? samples.map((v) => p.compare.format(v))
              : null,
          }
        : null,
    }),
  );
}
