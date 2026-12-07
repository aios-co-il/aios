import { describe, expect, it } from "vitest";
import {
  canSwitchReportSync,
  isAdReport,
  reportSwitchBadge,
} from "./reportSyncSwitch";

describe("canSwitchReportSync", () => {
  it("offers the switch on a Google Analytics report", () => {
    expect(canSwitchReportSync({ integration_type: "google_analytics" })).toBe(
      true,
    );
  });

  it("offers the switch on any switched-off table so it can be turned back on", () => {
    expect(
      canSwitchReportSync({
        integration_type: "ahrefs",
        campaign_active: false,
      }),
    ).toBe(true);
  });

  it("hides the switch on an unsynced table that is on", () => {
    expect(
      canSwitchReportSync({
        integration_type: "ahrefs",
        campaign_active: true,
      }),
    ).toBe(false);
  });
});

describe("isAdReport", () => {
  it("labels ad reports as campaigns and analytics as reports", () => {
    expect(isAdReport({ integration_type: "google_ads" })).toBe(true);
    expect(isAdReport({ integration_type: "google_analytics" })).toBe(false);
  });
});

describe("reportSwitchBadge", () => {
  it("names an Analytics report a report, not a campaign", () => {
    expect(
      reportSwitchBadge({
        integration_type: "google_analytics",
        campaign_active: false,
      }),
    ).toBe("⭕ דוח לא פעיל");
  });
});
