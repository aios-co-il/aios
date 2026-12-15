import { describe, expect, it } from "vitest";

import { findTriggeredAlerts } from "./triggeredAlerts";
import type { ReportAlert } from "./types";

const TODAY = new Date("2026-12-11T10:00:00");

/** An active alert with the given rule. */
function alert(rule: Partial<ReportAlert>): ReportAlert {
  return {
    id: "a1",
    name: "Alert",
    metric: "spend",
    comparison_type: "week_over_week",
    operator: "increase",
    threshold: 10,
    is_percentage: true,
    is_active: true,
    ...rule,
  };
}

/** A row of campaign c1 on a date. */
function row(date: string, data: Record<string, unknown>) {
  return { data: { date, campaign_id: "c1", campaign_name: "C1", ...data } };
}

describe("findTriggeredAlerts", () => {
  it("fires a week-over-week rise per campaign, as bad news for spend", () => {
    const records = [
      row("2026-12-01", { spend: 100 }),
      row("2026-12-08", { spend: 150 }),
    ];

    const [hit] = findTriggeredAlerts([alert({})], records, null, TODAY);

    expect(hit).toMatchObject({
      campaignId: "c1",
      campaignName: "C1",
      currentValue: 150,
      previousValue: 100,
      changePercent: 50,
      isNegative: true,
      isBlocking: false,
    });
  });

  it("skips a campaign with nothing in the previous period", () => {
    const records = [row("2026-12-08", { spend: 150 })];

    expect(findTriggeredAlerts([alert({})], records, null, TODAY)).toEqual([]);
  });

  it("compares cost per lead of the last 7 days with a target", () => {
    const rule = alert({
      metric: "cost_per_lead",
      comparison_type: "vs_target",
      operator: "above",
      threshold: 20,
    });
    const records = [row("2026-12-09", { spend: 90, leads: 3 })];

    const [hit] = findTriggeredAlerts([rule], records, null, TODAY);

    expect(hit).toMatchObject({
      currentValue: 30,
      previousValue: 20,
      isNegative: true,
    });
  });

  it("reports a blocked account even without rows, and Meta blocks but not manual pauses", () => {
    const rule = alert({ comparison_type: "no_data" });
    const settings = { account_status: "unsettled" };
    const records = [
      row("2026-12-09", { effective_status: "DISAPPROVED" }),
      {
        data: {
          date: "2026-12-09",
          campaign_id: "c2",
          effective_status: "WITH_ISSUES",
          configured_status: "PAUSED",
        },
      },
    ];

    const withoutRows = findTriggeredAlerts([rule], [], settings, TODAY);
    const withRows = findTriggeredAlerts([rule], records, null, TODAY);

    expect(withoutRows.map((a) => a.blockingReason)).toEqual([
      "בעיית תשלום - יש להסדיר את האשראי",
    ]);
    expect(withRows.map((a) => [a.campaignId, a.blockingReason])).toEqual([
      ["c1", "קמפיין לא מאושר - הפרת מדיניות"],
    ]);
  });
});
