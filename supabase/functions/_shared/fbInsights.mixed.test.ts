import { assertEquals } from "jsr:@std/assert@1";
import { buildAllLevelInsightRecords } from "./fbInsights.ts";
import {
  buildResultLeadTypeMap,
  buildResultLeadTypeMaps,
} from "./fb-insights/resultLeadTypes.ts";

// A client's sales-day lead campaign, its ad sets shaped as Meta returned
// them on 2026-12-08 (ids and URL replaced). Ads Manager shows the campaign's Result as "mixed": one ad set
// counts the thank-you-page custom conversion, the other the pixel Lead
// event, which this site fires on almost every landing page view. Daily counts
// below are illustrative; their shape (pixel Lead ≈ page views, few
// thank-you conversions) is the one Meta reported for 1-8.12.
const CAMPAIGN = "120250000000000100";
const THANK_YOU_ADSET = "120250000000000101";
const PIXEL_LEAD_ADSET = "120250000000000102";
const THANK_YOU_CC = "1000000000000001";
const THANK_YOU_RULE =
  '{"and":[{"event":{"eq":"PageView"}},{"or":[{"URL":{"i_contains":"action=thankyou"}}]},{"or":[{"URL":{"i_contains":"news.example.com"}}]}]}';

const adsets = [
  {
    id: THANK_YOU_ADSET,
    campaign_id: CAMPAIGN,
    optimization_goal: "OFFSITE_CONVERSIONS",
    promoted_object: { custom_event_type: "LEAD", pixel_rule: THANK_YOU_RULE },
  },
  {
    id: PIXEL_LEAD_ADSET,
    campaign_id: CAMPAIGN,
    optimization_goal: "OFFSITE_CONVERSIONS",
    promoted_object: { custom_event_type: "LEAD" },
  },
];
const objectives = { [CAMPAIGN]: "OUTCOME_LEADS" };
const statuses = {
  [CAMPAIGN]: {
    id: CAMPAIGN,
    name: "יום מכירות",
    objective: "OUTCOME_LEADS",
    effective_status: "ACTIVE",
    configured_status: "ACTIVE",
  },
};

function actions(pixelLeads: number, thankYou: number, pageViews: number) {
  return [
    { action_type: "offsite_conversion.fb_pixel_lead", value: `${pixelLeads}` },
    { action_type: "lead", value: `${pixelLeads}` },
    { action_type: "landing_page_view", value: `${pageViews}` },
    ...(thankYou > 0
      ? [
          {
            action_type: `offsite_conversion.custom.${THANK_YOU_CC}`,
            value: `${thankYou}`,
          },
        ]
      : []),
  ];
}

const DAY = "2026-12-07";
const QUIET_DAY = "2026-12-08";
const ROWS: Record<string, Array<Record<string, unknown>>> = {
  campaign: [
    { date_start: DAY, spend: "76.29", actions: actions(60, 3, 52) },
    { date_start: QUIET_DAY, spend: "18.66", actions: actions(18, 0, 13) },
  ],
  adset: [
    {
      date_start: DAY,
      adset_id: THANK_YOU_ADSET,
      spend: "76.29",
      actions: actions(58, 3, 50),
    },
    {
      date_start: DAY,
      adset_id: PIXEL_LEAD_ADSET,
      spend: "0",
      actions: actions(2, 0, 2),
    },
    {
      date_start: QUIET_DAY,
      adset_id: THANK_YOU_ADSET,
      spend: "18.66",
      actions: actions(18, 0, 13),
    },
  ],
  ad: [],
};

const LISTED_CONVERSIONS = [
  { id: THANK_YOU_CC, custom_event_type: "LEAD", pixel_rule: THANK_YOU_RULE },
];

/**
 * Graph stub: the account's custom conversions and each level's insights. A
 * conversion shared from another account is not in the account's list.
 */
function graphStub(conversions: Array<Record<string, string>>) {
  return (input: string | URL | Request) => answer(String(input), conversions);
}

/** One Graph answer for the stub. */
async function answer(url: string, conversions: Array<Record<string, string>>) {
  if (url.includes("/customconversions")) {
    return Response.json({ data: conversions });
  }
  const level = url.match(/insights\?level=(campaign|adset|ad)&/)?.[1];
  return Response.json({
    data: (ROWS[level ?? ""] ?? []).map((row) => ({
      campaign_id: CAMPAIGN,
      campaign_name: "יום מכירות",
      impressions: "1000",
      ...row,
    })),
  });
}

async function syncedRows(conversions = LISTED_CONVERSIONS) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = graphStub(conversions) as typeof fetch;
  try {
    const { records } = await buildAllLevelInsightRecords(
      "act_1",
      DAY,
      QUIET_DAY,
      "token",
      statuses,
      buildResultLeadTypeMaps(adsets, objectives),
      { [CAMPAIGN]: "OFFSITE_CONVERSIONS" },
      { byCampaign: {}, byAdset: {} },
      { byCampaign: {}, byAdset: {} },
    );
    return records;
  } finally {
    globalThis.fetch = realFetch;
  }
}

function leadsOf(
  rows: Awaited<ReturnType<typeof syncedRows>>,
  level: string,
  date: string,
  adsetId?: string,
) {
  return rows
    .filter(
      (row) =>
        row.entity_level === level &&
        row.date === date &&
        (!adsetId || row.adset_id === adsetId),
    )
    .map((row) => row.leads);
}

Deno.test("a campaign with mixed ad set results", async (t) => {
  const rows = await syncedRows();

  await t.step("has no campaign-wide result type", () => {
    assertEquals(buildResultLeadTypeMap(adsets, objectives), {});
  });

  await t.step("counts each ad set by its own result", () => {
    assertEquals(leadsOf(rows, "adset", DAY, THANK_YOU_ADSET), [3]);
    assertEquals(leadsOf(rows, "adset", DAY, PIXEL_LEAD_ADSET), [2]);
  });

  await t.step(
    "stores the sum of its ad sets, not the pixel Lead event (was 60)",
    () => {
      assertEquals(leadsOf(rows, "campaign", DAY), [5]);
      const campaignRow = rows.find(
        (row) => row.entity_level === "campaign" && row.date === DAY,
      );
      assertEquals(campaignRow?.cost_per_lead, 76.29 / 5);
    },
  );

  await t.step(
    "keeps a zero day of the account's thank-you conversion (was 18)",
    () => {
      assertEquals(leadsOf(rows, "adset", QUIET_DAY, THANK_YOU_ADSET), [0]);
      assertEquals(leadsOf(rows, "campaign", QUIET_DAY), [0]);
    },
  );
});

Deno.test(
  "a zero day of a shared thank-you conversion stays 0 (was the pixel Lead count)",
  async () => {
    const rows = await syncedRows([]);

    assertEquals(leadsOf(rows, "adset", QUIET_DAY, THANK_YOU_ADSET), [0]);
    assertEquals(leadsOf(rows, "campaign", QUIET_DAY), [0]);
    assertEquals(leadsOf(rows, "campaign", DAY), [5]);
  },
);
