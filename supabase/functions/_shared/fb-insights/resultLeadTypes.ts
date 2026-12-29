import { metaObjectiveGoal } from "../meta-ads/campaign-objectives.ts";
import type { GraphAdset } from "./adsets.ts";
import {
  extractPixelRuleEvent,
  ruleConversionResultType,
} from "./customConversionRules.ts";

/** Campaign and ad set ids → the exact result action_type(s) the sync counts. */
export type ResultLeadTypeMaps = {
  byCampaign: Record<string, Array<string>>;
  byAdset: Record<string, Array<string>>;
};

/**
 * Both result maps the syncs pass to `buildAllLevelInsightRecords`: one per
 * campaign (dropped when its ad sets disagree) and one per ad set.
 */
export function buildResultLeadTypeMaps(
  adsets: Array<GraphAdset>,
  campaignObjectives: Record<string, string | null | undefined> = {},
): ResultLeadTypeMaps {
  return {
    byCampaign: buildResultLeadTypeMap(adsets, campaignObjectives),
    byAdset: buildAdsetResultLeadTypeMap(adsets, campaignObjectives),
  };
}

/**
 * Build campaign_id → result action_type(s) map from a list of ad sets
 * (each `{ campaign_id, optimization_goal, promoted_object }`).
 * `campaignObjectives` supplies the objective as a signal for the resolver.
 */
export function buildResultLeadTypeMap(
  adsets: Array<GraphAdset>,
  campaignObjectives: Record<string, string | null | undefined> = {},
): Record<string, Array<string>> {
  const map: Record<string, Array<string>> = {};
  // A campaign whose ad sets optimize for different results has no single
  // Result: its rows keep the fallback, which counts every lead signal.
  const mixed = new Set<string>();
  for (const as of adsets || []) {
    const cid = String(as?.campaign_id || "");
    const types = resolveResultLeadTypes(
      as?.promoted_object,
      as?.optimization_goal,
      campaignObjectives[cid],
    );
    if (!cid || !types?.length) {
      continue;
    }
    if (map[cid] && map[cid].join() !== types.join()) {
      mixed.add(cid);
    }
    map[cid] ??= types;
  }
  mixed.forEach((cid) => delete map[cid]);
  return map;
}

/**
 * Ad set id → its own result action_type(s). Ad set and ad rows count their ad
 * set's Result even when the campaign's ad sets optimize for different events
 * (a sales-day campaign with a thank-you-page conversion beside the pixel Lead
 * event, which Ads Manager shows as a "mixed" campaign).
 */
export function buildAdsetResultLeadTypeMap(
  adsets: Array<GraphAdset>,
  campaignObjectives: Record<string, string | null | undefined> = {},
): Record<string, Array<string>> {
  const map: Record<string, Array<string>> = {};
  for (const as of adsets || []) {
    const adsetId = String(as?.id || "");
    const types = resolveResultLeadTypes(
      as?.promoted_object,
      as?.optimization_goal,
      campaignObjectives[String(as?.campaign_id || "")],
    );
    if (adsetId && types?.length) {
      map[adsetId] = types;
    }
  }
  return map;
}

/**
 * Resolve the EXACT action_type(s) Facebook counts as a campaign's "Result",
 * from an ad set's `promoted_object` + `optimization_goal`. This is what makes
 * the report match Ads Manager: instead of guessing across all lead-ish events
 * (and picking the broad `fb_pixel_lead` over the campaign's real optimized
 * event), we count only the event the campaign is actually optimized for.
 *
 * Returns an array of equivalent action_types (count = MAX across them), or
 * null when it can't be determined (caller falls back to the heuristic).
 */
export function resolveResultLeadTypes(
  promotedObject: GraphAdset["promoted_object"],
  optimizationGoal?: string | null,
  objective?: string | null,
): Array<string> | null {
  const po = promotedObject || {};
  const goal = String(optimizationGoal || "").toUpperCase();
  const obj = String(objective || "").toUpperCase();
  const cet = String(po.custom_event_type || "").toUpperCase();

  // Phone calls. Ads Manager's Result for these goals is "Calls" / "Per call
  // placed", even when the ad set also carries a pixel or page promoted_object.
  if (isCallOptimizationGoal(goal)) {
    return ["click_to_call_native_call_placed"];
  }

  // 1) Optimized for a custom conversion by its id. Insights report it as
  //    `offsite_conversion.custom.<id>` (בינת הופמן's webinar ad sets counted
  //    0 under the pixel custom-event name alone). Only a lead campaign counts
  //    it: a sales or traffic conversion is often a purchase thank-you page.
  if (po.custom_conversion_id) {
    const pixelCustom =
      "offsite_conversion.fb_pixel_custom." + po.custom_conversion_id;
    return metaObjectiveGoal(obj) === "leads"
      ? ["offsite_conversion.custom." + po.custom_conversion_id, pixelCustom]
      : [pixelCustom];
  }
  // 1b) A lead campaign's custom conversion given by its URL rule. Sales and
  //     traffic URL rules are often purchase thank-you pages: they keep their path.
  const rule = ruleConversionResultType(po.pixel_rule, metaObjectiveGoal(obj));
  if (rule) {
    return [rule];
  }
  // 2) Custom pixel event (e.g. trackCustom('NewLead')) — the common case here.
  //    Meta exposes the event name either as `custom_event_str` or embedded in
  //    the `pixel_rule` JSON ({"event":{"eq":"NewLead"}}). Handle both.
  if (cet === "OTHER" || cet === "" || cet === "CONTENT_VIEW") {
    const name = po.custom_event_str || extractPixelRuleEvent(po.pixel_rule);
    if (name) {
      return ["offsite_conversion.fb_pixel_custom." + name];
    }
  }
  // 3) Standard pixel events, mapped to their insights action_type.
  const STD: Record<string, Array<string>> = {
    LEAD: ["offsite_conversion.fb_pixel_lead"],
    COMPLETE_REGISTRATION: [
      "offsite_conversion.fb_pixel_complete_registration",
      "complete_registration",
    ],
    CONTACT: ["offsite_conversion.fb_pixel_contact", "contact"],
    SCHEDULE: ["offsite_conversion.fb_pixel_schedule", "schedule"],
    SUBMIT_APPLICATION: [
      "offsite_conversion.fb_pixel_submit_application",
      "submit_application",
    ],
    SUBSCRIBE: ["offsite_conversion.fb_pixel_subscribe", "subscribe"],
  };
  if (STD[cet]) {
    return STD[cet];
  }
  // PURCHASE / sales optimization is not a lead — let the caller handle it.
  if (cet === "PURCHASE") {
    return null;
  }

  // 4) No pixel event: on-Facebook instant Lead Form.
  if (goal === "LEAD_GENERATION" || goal === "QUALITY_LEAD") {
    return [
      "leadgen_grouped",
      "leadgen.other",
      "onsite_conversion.lead_grouped",
    ];
  }
  // 5) Messaging / conversations.
  if (
    goal === "CONVERSATIONS" ||
    obj === "OUTCOME_ENGAGEMENT" ||
    obj === "MESSAGES"
  ) {
    return [
      "onsite_conversion.messaging_conversation_started_7d",
      "messaging_conversation_started_7d",
    ];
  }
  return null;
}

/** Ad set goals whose Ads Manager Result is a phone call. */
export const CALL_OPTIMIZATION_GOALS = [
  "QUALITY_CALL",
  "MEANINGFUL_CALL_ATTEMPT",
] as const;

/** Whether an ad set goal's Ads Manager Result is a phone call. */
export function isCallOptimizationGoal(
  goal: string | null | undefined,
): boolean {
  return (CALL_OPTIMIZATION_GOALS as ReadonlyArray<string>).includes(
    String(goal || "").toUpperCase(),
  );
}
