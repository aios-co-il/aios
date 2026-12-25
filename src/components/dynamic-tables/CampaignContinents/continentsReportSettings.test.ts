import { describe, expect, it } from "vitest";
import { campaignContinent } from "./campaignContinent";
import { parseContinentsReportSettings } from "./continentsReportSettings";

describe("parseContinentsReportSettings", () => {
  it("leaves a dashboard without the setting as every client has it", () => {
    const standard = { groupByDestination: false, movedDestinations: {} };

    expect(
      parseContinentsReportSettings({ default_report_mode: "leads" }),
    ).toStrictEqual(standard);
    expect(parseContinentsReportSettings(undefined)).toStrictEqual(standard);
    expect(
      parseContinentsReportSettings({
        continents_report: { moved_destinations: { מרוקו: "mars" } },
      }),
    ).toStrictEqual(standard);
  });

  it("moves a destination to the continent the dashboard counts it under", () => {
    const { groupByDestination, movedDestinations } =
      parseContinentsReportSettings({
        continents_report: {
          group_by_destination: true,
          moved_destinations: { מרוקו: "europe" },
        },
      });

    expect(groupByDestination).toBe(true);
    expect(campaignContinent("טיול למרוקו", movedDestinations)).toBe("europe");
    expect(campaignContinent("טיול לקניה", movedDestinations)).toBe("africa");
    expect(campaignContinent("טיול למרוקו")).toBe("africa");
  });
});
