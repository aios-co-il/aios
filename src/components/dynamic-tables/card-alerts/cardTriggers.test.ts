import { describe, expect, it } from "vitest";

import type { ReportAlert } from "../active-alerts/types";
import { findCardAlerts } from "./cardTriggers";

const TODAY = new Date("2026-12-11T10:00:00");

/** An active alert with the given rule. */
function alert(rule: Partial<ReportAlert>): ReportAlert {
  return {
    id: "a1",
    name: "Alert",
    metric: "leads",
    comparison_type: "week_over_week",
    operator: "decrease",
    threshold: 10,
    is_percentage: true,
    is_active: true,
    ...rule,
  };
}

describe("findCardAlerts", () => {
  it("sums every campaign, and a drop in leads is not marked as bad news", () => {
    const records = [
      { data: { date: "2026-12-01", campaign_id: "c1", leads: 6 } },
      { data: { date: "2026-12-02", campaign_id: "c2", leads: 4 } },
      { data: { date: "2026-12-08", campaign_id: "c1", leads: 5 } },
    ];

    const [hit] = findCardAlerts([alert({})], records, null, TODAY);

    expect(hit).toMatchObject({
      currentValue: 5,
      previousValue: 10,
      changePercent: -50,
      isNegative: false,
    });
    expect(hit.campaignName).toBeUndefined();
  });

  it("labels account and campaign blocks briefly, skipping manual pauses", () => {
    const rule = alert({ comparison_type: "no_data" });
    const records = [
      {
        data: {
          date: "2026-12-09",
          campaign_id: "c1",
          campaign_name: "C1",
          effective_status: "PENDING_BILLING_INFO",
        },
      },
      {
        data: {
          date: "2026-12-09",
          campaign_id: "c2",
          effective_status: "DISAPPROVED",
          configured_status: "PAUSED",
        },
      },
    ];

    const hits = findCardAlerts(
      [rule],
      records,
      { account_status: "closed" },
      TODAY,
    );

    expect(hits.map((h) => [h.campaignName, h.blockingReason])).toEqual([
      [undefined, "חשבון הפרסום נסגר"],
      ["C1", "בעיית אשראי"],
    ]);
  });
});
