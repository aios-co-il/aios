import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type {
  AlertIntegrationSettings,
  AlertRecord,
  ReportAlert,
} from "./types";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

const METRICS = [
  "spend",
  "leads",
  "cost_per_lead",
  "cpm",
  "ctr",
  "clicks",
  "impressions",
  "purchases",
];

/** A seeded alert row. */
function alert(r: () => number, i: number): ReportAlert {
  const comparison = pickOf(r, [
    "week_over_week",
    "month_over_month",
    "vs_target",
    "no_data",
    "other",
  ]);
  return {
    id: `a${i}`,
    name: `alert ${i}`,
    metric: pickOf(r, METRICS),
    comparison_type: comparison,
    operator: pickOf(r, [
      "increase",
      "decrease",
      "above",
      "below",
      "no_data_days",
    ]),
    threshold: pickOf(r, [0, 5, 20, 50, 150, 1000]),
    is_percentage: r() < 0.5,
    is_active: true,
  };
}

/** A seeded report row within the last 70 days of 11.12.2026. */
function record(r: () => number): AlertRecord {
  const day = new Date(Date.UTC(2026, 11, 11 - Math.floor(r() * 70)));
  return {
    data: {
      [r() < 0.9 ? "date" : "Date"]: day.toISOString().slice(0, 10),
      campaign_id: r() < 0.85 ? pickOf(r, ["c1", "c2", "c3"]) : undefined,
      campaign_name: pickOf(r, ["Summer", "Leads IL", undefined]),
      spend: Math.round(r() * 900),
      leads: Math.floor(r() * 12),
      impressions: Math.floor(r() * 20000),
      clicks: Math.floor(r() * 300),
      purchases: Math.floor(r() * 5),
      effective_status: pickOf(r, [
        "ACTIVE",
        "WITH_ISSUES",
        "DISAPPROVED",
        "PENDING_BILLING_INFO",
        "ADSET_PAUSED",
        "CAMPAIGN_PAUSED",
      ]),
      configured_status: pickOf(r, ["ACTIVE", "PAUSED"]),
    },
  };
}

/** One seeded call: alerts, rows and the account settings. */
export function triggeredAlertsCase(seed: number): {
  alerts: Array<ReportAlert>;
  records: Array<AlertRecord>;
  settings: AlertIntegrationSettings | undefined;
} {
  const r = prng(seed * 6271 + 31);
  return {
    alerts: Array.from({ length: Math.floor(r() * 4) }, (_, i) => alert(r, i)),
    records: Array.from({ length: Math.floor(r() * 40) }, () => record(r)),
    settings: pickOf(r, [
      undefined,
      null,
      { account_status: "1" },
      { account_status: "2", account_disable_reason: "1" },
      { account_status: "3" },
      { account_status: "disabled" },
      { account_status: "unsettled" },
    ]),
  };
}
