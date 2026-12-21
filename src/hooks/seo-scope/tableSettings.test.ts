import { describe, expect, it } from "vitest";
import { withSeoTableSettings } from "./tableSettings";

describe("SEO table settings", () => {
  it("narrows SEO table report-mode settings", () => {
    expect(
      withSeoTableSettings({
        id: "t",
        integration_settings: {
          campaign_type: "leads",
          default_report_mode: 3,
          clientId: "c",
        },
      }),
    ).toEqual({
      id: "t",
      integration_settings: { campaign_type: "leads", clientId: "c" },
    });
    expect(
      withSeoTableSettings({ id: "t", integration_settings: "x" })
        .integration_settings,
    ).toBeNull();
  });
});
