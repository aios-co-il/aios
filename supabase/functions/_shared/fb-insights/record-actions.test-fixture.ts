import { INSTAGRAM_FOLLOWS_FIELD } from "./instagramFollows.ts";
import { picker } from "./seeded-random.test-fixture.ts";

export { picker, seededRandom } from "./seeded-random.test-fixture.ts";

/**
 * Shared seeded vocabulary for the fbInsights characterization fixtures:
 * the action types, objectives and goals the lead counting branches on.
 */

export const ACTION_TYPES = [
  "lead",
  "leadgen_grouped",
  "leadgen.other",
  "onsite_conversion.lead_grouped",
  "offsite_conversion.fb_pixel_lead",
  "app_custom_event.fb_mobile_lead",
  "complete_registration",
  "offsite_conversion.fb_pixel_complete_registration",
  "contact",
  "schedule",
  "onsite_conversion.messaging_conversation_started_7d",
  "messaging_conversation_started_7d",
  "onsite_conversion.messaging_first_reply",
  "messaging_first_reply",
  "click_to_call_native_call_placed",
  "onsite_conversion.messaging_user_call_placed",
  "click_to_call_native_20s_call_connect",
  "onsite_conversion.click_to_call",
  "call_confirm_grouped",
  "omni_purchase",
  "offsite_conversion.fb_pixel_purchase",
  "purchase",
  "omni_add_to_cart",
  "add_to_cart",
  "omni_initiated_checkout",
  "offsite_conversion.fb_pixel_initiate_checkout",
  "video_view",
  "video_thruplay_watched_actions",
  "post_engagement",
  "page_engagement",
  "link_click",
  "landing_page_view",
  "leadgen_form_opened",
  "lead_form_open",
  "like",
  "onsite_conversion.follow",
  "offsite_conversion.custom.111",
  "offsite_conversion.custom.222",
  "offsite_conversion.fb_pixel_custom.NewLead",
  "offsite_conversion.fb_pixel_custom",
];

export const OBJECTIVES = [
  "OUTCOME_LEADS",
  "OUTCOME_SALES",
  "OUTCOME_TRAFFIC",
  "OUTCOME_ENGAGEMENT",
  "OUTCOME_AWARENESS",
  "MESSAGES",
  "LINK_CLICKS",
  "CONVERSIONS",
  "LEAD_GENERATION",
  "REACH",
  "VIDEO_VIEWS",
  "",
];

export const OPTIMIZATION_GOALS = [
  "LEAD_GENERATION",
  "OFFSITE_CONVERSIONS",
  "CONVERSATIONS",
  "QUALITY_CALL",
  "THRUPLAY",
  "LINK_CLICKS",
  "LANDING_PAGE_VIEWS",
  "POST_ENGAGEMENT",
  "VALUE",
  "IMPRESSIONS",
  "PROFILE_VISIT",
];

export const ECOMMERCE_EVENTS = [
  "PURCHASE",
  "INITIATED_CHECKOUT",
  "ADD_TO_CART",
  "CONTENT_VIEW",
  "SEARCH",
  "LEAD",
];
export const DESTINATIONS = [
  "WEBSITE",
  "INSTAGRAM_PROFILE",
  "FACEBOOK_PAGE",
  "",
];

/** Random action list for one row. */
export function actionsOf(random: () => number) {
  const { pick, chance, count } = picker(random);
  const size = Math.floor(random() * 7);
  return Array.from({ length: size }, () => ({
    action_type: pick(ACTION_TYPES),
    value: chance(0.05) ? "x" : count(),
  }));
}

/** One random insights row of a campaign (and maybe an ad set and ad). */
export function insightRow(random: () => number, campaignId: string) {
  const { pick, chance, count } = picker(random);
  const adsetId = chance(0.5) ? `as${Math.floor(random() * 3)}` : undefined;
  return {
    date_start: "2026-11-0" + (1 + Math.floor(random() * 9)),
    campaign_id: campaignId,
    campaign_name: pick(["לידים", "WhatsApp סדנה", "מכירות", "ווטסאפ", ""]),
    adset_id: adsetId,
    adset_name: adsetId ? "קבוצה" : undefined,
    ad_id: adsetId && chance(0.5) ? "ad1" : undefined,
    impressions: count(),
    reach: count(),
    frequency: String(random() * 3),
    clicks: count(),
    inline_link_clicks: chance(0.5) ? count() : undefined,
    cpm: String(random() * 50),
    ctr: String(random() * 4),
    spend: chance(0.2) ? "0" : String(Math.round(random() * 50000) / 100),
    actions: chance(0.9) ? actionsOf(random) : undefined,
    conversions: chance(0.4) ? actionsOf(random) : undefined,
    action_values: [
      { action_type: pick(ACTION_TYPES), value: String(random() * 900) },
    ],
    [INSTAGRAM_FOLLOWS_FIELD]: chance(0.3) ? count() : undefined,
  };
}
