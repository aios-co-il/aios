import { assertEquals } from "jsr:@std/assert@1";
import { buildInsightRecord, buildResultMetricMaps } from "./fbInsights.ts";

// A WhatsApp leads campaign whose ad sets optimize for conversations but
// still carry an Add To Cart pixel event in their promoted object. Ads Manager
// shows conversations as the Result; the report showed a sales campaign with
// 0 add-to-carts.
const CAMPAIGN = "120250000000000200";
const ADSET = "120250000000000201";
const whatsappAdset = {
  id: ADSET,
  campaign_id: CAMPAIGN,
  optimization_goal: "CONVERSATIONS",
  destination_type: "WHATSAPP",
  promoted_object: {
    pixel_id: "1000000000000002",
    custom_event_type: "ADD_TO_CART",
  },
};

function campaignRow(adsets: Array<typeof whatsappAdset>) {
  return buildInsightRecord(
    {
      date_start: "2026-12-08",
      campaign_id: CAMPAIGN,
      campaign_name: "WhatsApp leads",
      spend: "50",
      actions: [
        {
          action_type: "onsite_conversion.messaging_conversation_started_7d",
          value: "3",
        },
      ],
    },
    {
      [CAMPAIGN]: {
        id: CAMPAIGN,
        name: "WhatsApp leads",
        objective: "OUTCOME_LEADS",
        effective_status: "ACTIVE",
        configured_status: "ACTIVE",
      },
    },
    {},
    { [CAMPAIGN]: "CONVERSATIONS" },
    buildResultMetricMaps(adsets),
  );
}

Deno.test(
  "a conversations ad set's stale pixel event is not its result",
  () => {
    const record = campaignRow([whatsappAdset]);
    assertEquals(record.campaign_type, "lead");
    assertEquals(record.result_kind === "add_to_cart", false);
    assertEquals(record.conversations, 3);
  },
);

Deno.test("a conversions ad set's pixel event is still its result", () => {
  const maps = buildResultMetricMaps([
    { ...whatsappAdset, optimization_goal: "OFFSITE_CONVERSIONS" },
  ]);
  assertEquals(maps.byAdset[ADSET]?.kind, "add_to_cart");
});
