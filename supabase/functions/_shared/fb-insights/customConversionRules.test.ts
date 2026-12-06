import { assertEquals } from "jsr:@std/assert@1";
import { buildInsightRecord, buildResultLeadTypeMap } from "../fbInsights.ts";
import type { AccountCustomConversions } from "./customConversionLeads.ts";
import {
  expandRuleResultTypes,
  normalizePixelRule,
  ruleConversionResultType,
} from "./customConversionRules.ts";

// בינת הופמן's webinar campaigns, Nov 29 - Dec 5 2026. Each ad set optimizes
// for a custom conversion given only by its URL rule. Ads Manager's Results:
// men 188 ("ליד - דרך המלך גברים", a LEAD conversion the account lists) and
// USA 51 ("ליד - וובינר", shared from another account, so not listed).
const MEN_CC = "1622069949216730";
const WEBINAR_CC = "1485481845364397";
const MEN_RULE =
  '{"and":[{"event":{"eq":"PageView"}},{"or":[{"URL":{"i_contains":"king.binat.net\\/thanks"}}]}]}';
const WEBINAR_RULE =
  '{"and":[{"event":{"eq":"PageView"}},{"or":[{"URL":{"i_contains":"toda_raba"}}]}]}';
const MEN_CAMPAIGN = "120252744152610275";
const USA_CAMPAIGN = "120252639978200275";

const conversions: AccountCustomConversions = {
  leadIds: new Set([MEN_CC]),
  rules: new Map([[normalizePixelRule(MEN_RULE) ?? "", [MEN_CC]]]),
};

const leadTypes = buildResultLeadTypeMap(
  [
    {
      campaign_id: MEN_CAMPAIGN,
      optimization_goal: "OFFSITE_CONVERSIONS",
      promoted_object: { custom_event_type: "LEAD", pixel_rule: MEN_RULE },
    },
    {
      campaign_id: USA_CAMPAIGN,
      optimization_goal: "OFFSITE_CONVERSIONS",
      promoted_object: { custom_event_type: "OTHER", pixel_rule: WEBINAR_RULE },
    },
  ],
  { [MEN_CAMPAIGN]: "OUTCOME_LEADS", [USA_CAMPAIGN]: "OUTCOME_LEADS" },
);

/** The leads the sync stores for one campaign's week, as one insights row. */
function storedLeads(
  campaignId: string,
  actions: Array<{ action_type: string; value: string }>,
  accountConversions: AccountCustomConversions | null = conversions,
) {
  return buildInsightRecord(
    {
      date_start: "2026-11-29",
      campaign_id: campaignId,
      campaign_name: "DMM_WEBINAR",
      impressions: "5000",
      clicks: "400",
      spend: "870.29",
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

const menWeek = [
  { action_type: "offsite_conversion.fb_pixel_lead", value: "176" },
  {
    action_type: "offsite_conversion.fb_pixel_complete_registration",
    value: "175",
  },
  { action_type: `offsite_conversion.custom.${MEN_CC}`, value: "188" },
  { action_type: `offsite_conversion.custom.${WEBINAR_CC}`, value: "1" },
  { action_type: "lead", value: "176" },
];
const usaWeek = [
  { action_type: "offsite_conversion.fb_pixel_lead", value: "1" },
  {
    action_type: "offsite_conversion.fb_pixel_complete_registration",
    value: "1",
  },
  { action_type: `offsite_conversion.custom.${MEN_CC}`, value: "1" },
  { action_type: `offsite_conversion.custom.${WEBINAR_CC}`, value: "51" },
  { action_type: "lead", value: "1" },
];

Deno.test(
  "a lead campaign optimized for a URL-rule custom conversion",
  async (t) => {
    await t.step(
      "counts the conversion the account defines by that rule",
      () => {
        // Was the pixel Lead event (176), not Ads Manager's Result.
        assertEquals(storedLeads(MEN_CAMPAIGN, menWeek), 188);
      },
    );

    await t.step("counts a conversion shared from another account", () => {
      // Was 1: the "PageView" custom event resolved to nothing.
      assertEquals(storedLeads(USA_CAMPAIGN, usaWeek), 51);
    });

    await t.step(
      "without the account's list, takes the largest conversion",
      () => {
        assertEquals(storedLeads(USA_CAMPAIGN, usaWeek, null), 51);
      },
    );
  },
);

Deno.test("ruleConversionResultType", async (t) => {
  await t.step("a named custom event keeps the event path", () => {
    const rule =
      '{"and":[{"event":{"eq":"NewLead"}},{"URL":{"i_contains":"x"}}]}';
    assertEquals(ruleConversionResultType(rule, "leads"), null);
  });

  await t.step(
    "a rule without a URL condition is not a conversion rule",
    () => {
      assertEquals(
        ruleConversionResultType('{"event":{"eq":"PageView"}}', "leads"),
        null,
      );
    },
  );

  await t.step("a sales campaign keeps its path", () => {
    const map = buildResultLeadTypeMap(
      [
        {
          campaign_id: "s1",
          optimization_goal: "OFFSITE_CONVERSIONS",
          promoted_object: {
            custom_event_type: "OTHER",
            pixel_rule: WEBINAR_RULE,
          },
        },
      ],
      { s1: "OUTCOME_SALES" },
    );
    assertEquals(map.s1, ["offsite_conversion.fb_pixel_custom.PageView"]);
  });
});

Deno.test("expandRuleResultTypes leaves other result types alone", () => {
  const types = ["offsite_conversion.fb_pixel_lead"];
  assertEquals(expandRuleResultTypes(types, [], conversions.rules), types);
});
