import { STANDARD_INTENT_LEAD_TYPES } from "./intentLeads.ts";

/**
 * Traffic and awareness objectives: their leads are only details left or
 * messages, as for a sales campaign.
 */
export const DETAILS_AND_MESSAGES_OBJECTIVES: ReadonlySet<string> = new Set([
  "OUTCOME_TRAFFIC",
  "OUTCOME_AWARENESS",
  "LINK_CLICKS",
  "REACH",
  "BRAND_AWARENESS",
  "VIDEO_VIEWS",
]);

export const LEAD_ACTION_TYPES = [
  "lead", // Aggregate lead count
  "leadgen_grouped",
  "leadgen.other", // Facebook Lead Forms
  "offsite_conversion.fb_pixel_lead", // Landing page leads (standard pixel event)
  "onsite_conversion.lead_grouped", // On-site leads
  "app_custom_event.fb_mobile_lead", // App leads
  ...STANDARD_INTENT_LEAD_TYPES,
  // WhatsApp / Messaging conversions
  "onsite_conversion.messaging_conversation_started_7d",
  "messaging_conversation_started_7d",
  "onsite_conversion.messaging_first_reply",
  "messaging_first_reply",
  // Phone calls — Ads Manager "Calls" / "Per call placed"
  "click_to_call_native_call_placed",
  "onsite_conversion.messaging_user_call_placed",
  "click_to_call_native_20s_call_connect",
  "click_to_call_native_60s_call_connect",
];

/**
 * Completed calls, highest priority first. Meta reports one call under several
 * action_types (placed, 20s, 60s). Take the first that fired — never sum them.
 * `click_to_call_native_call_placed` is the "Calls placed" / "Per call placed" column.
 */
export const CALL_PLACED_ACTION_PRIORITY = [
  "click_to_call_native_call_placed",
  "onsite_conversion.messaging_user_call_placed",
  "click_to_call_native_20s_call_connect",
  "click_to_call_native_60s_call_connect",
] as const;

/**
 * Clicks that start a call, not a connected call. Fallback only when Meta
 * omits a placed-call count (otherwise confirmation clicks inflate CPL).
 */
export const CALL_CLICK_FALLBACK_TYPES = [
  "onsite_conversion.click_to_call",
  "call_confirm_grouped",
  "click_to_call_call_confirm",
  "click_to_call_callback_request_submitted",
] as const;

export function isKnownCallActionType(type: string): boolean {
  return (
    (CALL_PLACED_ACTION_PRIORITY as ReadonlyArray<string>).includes(type) ||
    (CALL_CLICK_FALLBACK_TYPES as ReadonlyArray<string>).includes(type)
  );
}

/** First non-zero call result. Placed calls win over confirm-click fallbacks. */
export function countCallLeads(
  sumByTypes: (types: Array<string>) => number,
  options: { includeClickFallbacks?: boolean } = {},
): number {
  for (const type of CALL_PLACED_ACTION_PRIORITY) {
    const value = sumByTypes([type]);
    if (value > 0) {
      return value;
    }
  }
  if (!options.includeClickFallbacks) {
    return 0;
  }
  for (const type of CALL_CLICK_FALLBACK_TYPES) {
    const value = sumByTypes([type]);
    if (value > 0) {
      return value;
    }
  }
  return 0;
}

// Facebook returns the same conversion under multiple action_types (e.g.
// 'purchase', 'omni_purchase', 'offsite_conversion.fb_pixel_purchase' all refer
// to the same event). Summing all of them inflates 2-3x vs the Ads Manager UI,
// so we pick ONE canonical type per metric, with fallbacks.
export const PURCHASE_ACTION_TYPE_PRIORITY = [
  "omni_purchase",
  "offsite_conversion.fb_pixel_purchase",
  "purchase",
];
export const ADD_TO_CART_ACTION_TYPE_PRIORITY = [
  "omni_add_to_cart",
  "offsite_conversion.fb_pixel_add_to_cart",
  "add_to_cart",
];
