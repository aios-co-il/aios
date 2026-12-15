import { assertEquals } from "jsr:@std/assert@1";
import { buildInsightRecord, buildResultLeadTypeMap } from "./fbInsights.ts";
import type { AccountCustomConversions } from "./fb-insights/customConversionLeads.ts";

// בינת הופמן's webinar campaigns as the production sync read them on
// 2026-12-06. Rows are Meta's daily insights; Ads Manager's Result is the
// ad set's custom conversion, reported as `offsite_conversion.custom.<id>`.
const MEN_CC = "1622069949216730"; // "ליד - דרך המלך גברים", listed, LEAD
const WEBINAR_CC = "1485481845364397"; // "ליד - וובינר", shared, not listed
const MEN_COPY = "120252744152610275";
const USA = "120252639978200275";
const MEN_RULE =
  '{"and":[{"event":{"eq":"PageView"}},{"or":[{"URL":{"i_contains":"king.binat.net\\/thanks"}}]}]}';

const accountConversions: AccountCustomConversions = {
  leadIds: new Set([MEN_CC]),
  rules: new Map(),
};

/** The leads the sync stores for one campaign-day row. */
function storedLeads(
  campaignId: string,
  promotedObject: Record<string, unknown>,
  actions: Array<{ action_type: string; value: string }>,
) {
  const leadTypes = buildResultLeadTypeMap(
    [
      {
        campaign_id: campaignId,
        optimization_goal: "OFFSITE_CONVERSIONS",
        promoted_object: promotedObject,
      },
    ],
    { [campaignId]: "OUTCOME_LEADS" },
  );
  return buildInsightRecord(
    {
      date_start: "2026-11-30",
      campaign_id: campaignId,
      campaign_name: "DMM_WEBINAR",
      spend: "125.64",
      actions,
    },
    {
      [campaignId]: {
        id: campaignId,
        name: "DMM",
        objective: "OUTCOME_LEADS",
        effective_status: "ACTIVE",
        configured_status: "ACTIVE",
      },
    },
    leadTypes,
    { [campaignId]: "OFFSITE_CONVERSIONS" },
    undefined,
    undefined,
    accountConversions,
  ).leads;
}

// MEN Copy, 2026-11-30: Result 15. Meta reports Complete Registration under
// three names; the report stored their sum, 45.
const menCopyDay = [
  { action_type: "offsite_conversion.fb_pixel_lead", value: "15" },
  { action_type: "lead", value: "15" },
  { action_type: "complete_registration", value: "15" },
  {
    action_type: "offsite_conversion.fb_pixel_complete_registration",
    value: "15",
  },
  { action_type: "omni_complete_registration", value: "15" },
  { action_type: `offsite_conversion.custom.${MEN_CC}`, value: "15" },
  { action_type: "landing_page_view", value: "60" },
];

// USA, 2026-12-02: Result 6 (the shared webinar conversion); the report stored 0.
const usaDay = [
  { action_type: "landing_page_view", value: "30" },
  { action_type: `offsite_conversion.custom.${WEBINAR_CC}`, value: "6" },
];

Deno.test(
  "an ad set optimized for a custom conversion by its id",
  async (t) => {
    await t.step("counts the conversion the account lists", () => {
      const leads = storedLeads(
        MEN_COPY,
        {
          pixel_id: "1447995845688669",
          custom_conversion_id: MEN_CC,
          custom_event_type: "LEAD",
          pixel_rule: MEN_RULE,
        },
        menCopyDay,
      );
      assertEquals(leads, 15);
    });

    await t.step("counts a conversion shared from another account", () => {
      const leads = storedLeads(
        USA,
        {
          pixel_id: "1447995845688669",
          custom_conversion_id: WEBINAR_CC,
          custom_event_type: "OTHER",
        },
        usaDay,
      );
      assertEquals(leads, 6);
    });
  },
);

Deno.test(
  "a lead campaign without a known result counts Complete Registration once",
  () => {
    // No promoted_object: the sync falls back to the website lead signals.
    const actions = menCopyDay.filter(
      (action) =>
        !action.action_type.startsWith("offsite_conversion.custom.") &&
        !action.action_type.endsWith("pixel_lead") &&
        action.action_type !== "lead",
    );
    assertEquals(storedLeads(MEN_COPY, {}, actions), 15);
  },
);

Deno.test("a sales ad set's custom conversion is not a lead result", () => {
  const map = buildResultLeadTypeMap(
    [
      {
        campaign_id: "s1",
        optimization_goal: "OFFSITE_CONVERSIONS",
        promoted_object: { custom_conversion_id: MEN_CC },
      },
    ],
    { s1: "OUTCOME_SALES" },
  );
  assertEquals(map.s1, [`offsite_conversion.fb_pixel_custom.${MEN_CC}`]);
});

Deno.test(
  "a campaign whose ad sets optimize for different conversions keeps every lead",
  () => {
    const OTHER_CC = "999";
    const leadTypes = buildResultLeadTypeMap(
      [MEN_CC, OTHER_CC].map((id) => ({
        campaign_id: "m1",
        optimization_goal: "OFFSITE_CONVERSIONS",
        promoted_object: { custom_conversion_id: id },
      })),
      { m1: "OUTCOME_LEADS" },
    );
    assertEquals(leadTypes.m1, undefined);
    const record = buildInsightRecord(
      {
        date_start: "2026-11-30",
        campaign_id: "m1",
        campaign_name: "mixed",
        spend: "100",
        actions: [
          { action_type: `offsite_conversion.custom.${MEN_CC}`, value: "10" },
          { action_type: `offsite_conversion.custom.${OTHER_CC}`, value: "20" },
        ],
      },
      {
        m1: {
          id: "m1",
          name: "mixed",
          objective: "OUTCOME_LEADS",
          effective_status: "ACTIVE",
          configured_status: "ACTIVE",
        },
      },
      leadTypes,
      { m1: "OFFSITE_CONVERSIONS" },
      undefined,
      undefined,
      { leadIds: new Set([MEN_CC, OTHER_CC]), rules: new Map() },
    );
    assertEquals(record.leads, 30);
  },
);
