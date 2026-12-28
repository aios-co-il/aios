import { metaObjectiveGoal } from "../../meta-ads/campaign-objectives.ts";
import {
  type AccountCustomConversions,
  customConversionLeads,
} from "../customConversionLeads.ts";
import { standardIntentLeads } from "../intentLeads.ts";
import { DETAILS_AND_MESSAGES_OBJECTIVES } from "../lead-action-types.ts";
import { isCallOptimizationGoal } from "../resultLeadTypes.ts";
import type { GraphInsight, CampaignStatus } from "../types.ts";
import type { InsightActions } from "./action-counts.ts";

/** What a row's campaign is set up for and each lead signal that fired. */
export type LeadSignals = {
  objectiveForLeads: string;
  isLeadFormObjective: boolean;
  detailsAndMessagesOnly: boolean;
  isMessagingObjective: boolean;
  optimizationGoal: string | null;
  optimizationUpper: string;
  callOptimized: boolean;
  formLeads: number;
  messagingLeads: number;
  pixelLeads: number;
  websiteLeads: number;
  aggregateLead: number;
};

/** Read the campaign's objective and goal and every lead signal of the row. */
export function leadSignals(
  insight: GraphInsight,
  { allActions, sumByTypes }: InsightActions,
  campaignStatuses: Record<string, CampaignStatus>,
  optimizationGoalsByCampaign: Record<string, string>,
  customConversions: AccountCustomConversions | null,
): LeadSignals {
  const _campaignStatusForLeads = campaignStatuses[insight.campaign_id];
  const _objectiveForLeads = String(
    _campaignStatusForLeads?.objective || "",
  ).toUpperCase();
  const _isSalesObjective =
    metaObjectiveGoal(_objectiveForLeads) === "ecommerce";
  // Sales, traffic and awareness campaigns count only people who left details
  // (a form or the pixel Lead event) or wrote on Messenger/WhatsApp. Their
  // custom conversions and intent events fire on thank-you and purchase pages
  // (Aimee's Instagram traffic campaign counted course buyers as leads).
  const _detailsAndMessagesOnly =
    _isSalesObjective ||
    DETAILS_AND_MESSAGES_OBJECTIVES.has(_objectiveForLeads);
  const optimizationGoal =
    optimizationGoalsByCampaign[String(insight.campaign_id || "")] || null;
  const optimizationUpper = String(optimizationGoal || "").toUpperCase();

  // Use MAX across overlapping form-lead action types instead of SUM.
  // FB reports the same submission under both leadgen_grouped AND
  // onsite_conversion.lead_grouped (and sometimes leadgen.other), so summing
  // them double- or triple-counts vs the Ads Manager "Results" column.
  const _formLeadsValue = Math.max(
    sumByTypes(["leadgen_grouped"]),
    sumByTypes(["leadgen.other"]),
    sumByTypes(["onsite_conversion.lead_grouped"]),
  );
  const _messagingLeadsValue = Math.max(
    sumByTypes(["onsite_conversion.messaging_conversation_started_7d"]),
    sumByTypes(["messaging_conversation_started_7d"]),
  );
  const _pixelLeadsValue = sumByTypes(["offsite_conversion.fb_pixel_lead"]);
  // Custom conversions count only when they are lead, registration or contact
  // conversions; a purchase thank-you page is not a lead. A sales campaign
  // skips them: they fire on its purchase page and would count every sale.
  const _customConversionLeadsValue = _detailsAndMessagesOnly
    ? 0
    : customConversionLeads(allActions, customConversions?.leadIds ?? null);
  // Standard intent events fired on landing pages (Complete Registration / etc.)
  const _standardIntentValue = standardIntentLeads((type) =>
    sumByTypes([type]),
  );

  // Single-source leads — match Ads Manager per campaign; never sum form + pixel
  // for the same campaign. MAX across pixel signals because FB reports the same
  // conversion under multiple action_types (fb_pixel_lead AND a custom
  // conversion); summing would double count.
  //
  // OUTCOME_LEADS can optimise for EITHER a Facebook Lead Form OR website pixel
  // leads ("לידים מהאתר") — use whichever signal actually fired.
  const _websiteLeads = Math.max(
    _pixelLeadsValue,
    _customConversionLeadsValue,
    _standardIntentValue,
  );

  return {
    objectiveForLeads: _objectiveForLeads,
    isLeadFormObjective: metaObjectiveGoal(_objectiveForLeads) === "leads",
    detailsAndMessagesOnly: _detailsAndMessagesOnly,
    isMessagingObjective: ["OUTCOME_ENGAGEMENT", "MESSAGES"].includes(
      _objectiveForLeads,
    ),
    optimizationGoal,
    optimizationUpper,
    callOptimized: isCallOptimizationGoal(optimizationUpper),
    formLeads: _formLeadsValue,
    messagingLeads: _messagingLeadsValue,
    pixelLeads: _pixelLeadsValue,
    websiteLeads: _websiteLeads,
    // FB's aggregate `lead` action_type is the deduplicated total across all
    // lead sources (form + pixel + custom). Used as a final fallback.
    aggregateLead: sumByTypes(["lead"]),
  };
}
