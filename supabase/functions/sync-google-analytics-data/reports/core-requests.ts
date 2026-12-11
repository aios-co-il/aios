import type { DateRange } from "./date-range.ts";

const SOURCE_METRICS = [
  { name: "sessions" },
  { name: "totalUsers" },
  { name: "newUsers" },
  { name: "screenPageViews" },
  { name: "bounceRate" },
  { name: "averageSessionDuration" },
  { name: "addToCarts" },
  { name: "ecommercePurchases" },
  { name: "purchaseRevenue" },
  { name: "totalRevenue" },
];

/** REPORT 1: traffic by source / medium (main metrics). */
export function trafficSourceRequest(range: DateRange) {
  return {
    dateRanges: [range],
    dimensions: [{ name: "sessionSourceMedium" }],
    metrics: SOURCE_METRICS,
    orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
    limit: 50,
  };
}

/** REPORT 2: daily trends. */
export function dailyRequest(range: DateRange) {
  return {
    dateRanges: [range],
    dimensions: [{ name: "date" }],
    metrics: [
      { name: "sessions" },
      { name: "totalUsers" },
      { name: "screenPageViews" },
      { name: "conversions" },
      { name: "addToCarts" },
      { name: "ecommercePurchases" },
      { name: "purchaseRevenue" },
      { name: "totalRevenue" },
    ],
    orderBys: [{ dimension: { dimensionName: "date" }, desc: false }],
  };
}

/** REPORT 3: daily source / medium breakdown, for date-synced source charts. */
export function dailySourceRequest(range: DateRange) {
  return {
    dateRanges: [range],
    dimensions: [{ name: "date" }, { name: "sessionSourceMedium" }],
    metrics: SOURCE_METRICS,
    orderBys: [
      { dimension: { dimensionName: "date" }, desc: false },
      { metric: { metricName: "sessions" }, desc: true },
    ],
    limit: 10000,
  };
}

/**
 * REPORT 5: traffic acquisition by session channel group. It uses
 * sessionDefaultChannelGroup to match GA4's "Traffic acquisition" report
 * (per-session classification, not first-user attribution).
 */
export function channelGroupRequest(range: DateRange) {
  return {
    dateRanges: [range],
    dimensions: [{ name: "date" }, { name: "sessionDefaultChannelGroup" }],
    metrics: [
      { name: "sessions" },
      { name: "engagedSessions" },
      { name: "engagementRate" },
      { name: "averageSessionDuration" },
      { name: "eventsPerSession" },
      { name: "totalUsers" },
      { name: "ecommercePurchases" },
      { name: "purchaseRevenue" },
      { name: "keyEvents" },
      { name: "totalRevenue" },
    ],
    orderBys: [
      { dimension: { dimensionName: "date" }, desc: false },
      { metric: { metricName: "sessions" }, desc: true },
    ],
    limit: 10000,
  };
}

/** REPORT 4: top pages. */
export function pagesRequest(range: DateRange) {
  return {
    dateRanges: [range],
    dimensions: [{ name: "pagePath" }],
    metrics: [
      { name: "screenPageViews" },
      { name: "sessions" },
      { name: "averageSessionDuration" },
    ],
    orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
    limit: 20,
  };
}
