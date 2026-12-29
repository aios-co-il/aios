import type { GraphInsight } from "../types.ts";
import type { FacebookCampaignType } from "../../meta-ads/campaign-objectives.ts";
import {
  ADD_TO_CART_ACTION_TYPE_PRIORITY,
  LEAD_ACTION_TYPES,
  PURCHASE_ACTION_TYPE_PRIORITY,
} from "../lead-action-types.ts";
import {
  RESULT_KIND_LABELS,
  type CampaignResultMetric,
} from "../result-kinds.ts";
import type { InsightActions } from "./action-counts.ts";
import type { CommerceCounts } from "./commerce.ts";
import type { EngagementCounts } from "./engagement.ts";
import type { ObjectiveFlags } from "./objective-flags.ts";

/** What the row's campaign type is decided from. */
export type CampaignTypeInputs = {
  leads: number;
  optimizationUpper: string;
  callOptimized: boolean;
  flags: ObjectiveFlags;
  commerce: CommerceCounts;
  engagement: EngagementCounts;
  configuredMetric: CampaignResultMetric | undefined;
};

/** Result kinds that are not a sale, so a configured one is not ecommerce. */
const NON_ECOMMERCE_KINDS = [
  "leads",
  "conversations",
  "video_views",
  "engagements",
  "link_clicks",
  "landing_page_views",
];

/** Which report table the row belongs to: ecommerce, traffic, lead or other. */
export function insightCampaignType(
  insight: GraphInsight,
  { actionTypeSet }: InsightActions,
  input: CampaignTypeInputs,
): FacebookCampaignType {
  const { flags, commerce, callOptimized } = input;
  const hasStrongEcommerceSignal =
    commerce.purchases > 0 ||
    commerce.purchaseValue > 0 ||
    PURCHASE_ACTION_TYPE_PRIORITY.some((type) => actionTypeSet.has(type)) ||
    flags.isEcommerceObjective;
  // add_to_cart alone is NOT enough — lead campaigns can have incidental ATC.
  const hasLeadSignal =
    input.leads > 0 ||
    LEAD_ACTION_TYPES.some((type) => actionTypeSet.has(type)) ||
    Array.from(actionTypeSet).some(
      (type) =>
        String(type).startsWith("offsite_conversion.custom") ||
        String(type).startsWith("offsite_conversion.fb_pixel_custom"),
    );
  const isMessagingLeadCampaign = messagingLeadCampaign(insight, input);

  // A configured ecommerce event (Purchase, Initiate Checkout, …) or a sales
  // objective is the campaign type. Pixel leads or a stray conversation must
  // not push it into the leads table — those columns are shown alongside it.
  const configuredEcommerce =
    !!input.configuredMetric &&
    input.configuredMetric.kind in RESULT_KIND_LABELS &&
    !NON_ECOMMERCE_KINDS.includes(input.configuredMetric.kind);
  return flags.isEcommerceObjective || configuredEcommerce
    ? "ecommerce"
    : flags.isTrafficObjective && !isMessagingLeadCampaign && !callOptimized
      ? "traffic"
      : flags.isLeadObjective || callOptimized || isMessagingLeadCampaign
        ? "lead"
        : hasStrongEcommerceSignal &&
            !(
              hasLeadSignal &&
              commerce.purchases === 0 &&
              commerce.purchaseValue === 0
            )
          ? "ecommerce"
          : hasLeadSignal
            ? "lead"
            : commerce.addToCart > 0 ||
                ADD_TO_CART_ACTION_TYPE_PRIORITY.some((type) =>
                  actionTypeSet.has(type),
                )
              ? "ecommerce"
              : "other";
}

/** A campaign that collects leads through WhatsApp or Messenger. */
function messagingLeadCampaign(
  insight: GraphInsight,
  { flags, engagement, optimizationUpper }: CampaignTypeInputs,
): boolean {
  return (
    flags.isMessagingObjective ||
    engagement.hasMessagingSignal ||
    engagement.conversations > 0 ||
    optimizationUpper.includes("MESSAGE") ||
    optimizationUpper.includes("CONVERSATION") ||
    /whatsapp|ווטסאפ|וואטסאפ|מסנג|messenger|click.?to.?message/i.test(
      String(insight.campaign_name || ""),
    )
  );
}
