import { describe, expect, it } from "vitest";
import { campaignChoices, readSavedCampaignMappings } from "./campaignMappings";

describe("WordPress campaign mapping snapshots", () => {
  it("retains numeric campaign choices and rejects non-finite display values", () => {
    expect(
      campaignChoices([{ data: { campaign_id: 0, campaign_name: 42 } }]),
    ).toEqual([{ campaign_id: "0", campaign_name: "42" }]);
    expect(
      campaignChoices([
        { data: { campaign_id: Number.NaN, campaign_name: false } },
      ]),
    ).toEqual([]);
    expect(
      campaignChoices([
        { data: { campaign_id: "a", campaign_name: "Zebra" } },
        { data: { campaign_id: "a", campaign_name: "Changed" } },
        { data: { campaign_id: "b", campaign_name: "Alpha" } },
      ]),
    ).toEqual([
      { campaign_id: "b", campaign_name: "Alpha" },
      { campaign_id: "a", campaign_name: "Zebra" },
    ]);
  });

  it("distinguishes an invalid saved map from a valid map with no text entries", () => {
    const mappings = readSavedCampaignMappings({
      campaign_form_mapping: {
        kept: "campaign",
        invalid: 12,
        ["__proto__"]: "legacy-campaign",
      },
      campaign_url_mapping: [],
    });

    expect(mappings).toEqual({
      campaign_form_mapping: {
        kept: "campaign",
        ["__proto__"]: "legacy-campaign",
      },
      campaign_url_mapping: null,
    });
    expect(
      readSavedCampaignMappings({ campaign_form_mapping: { invalid: 12 } })
        .campaign_form_mapping,
    ).toEqual({});
  });
});
