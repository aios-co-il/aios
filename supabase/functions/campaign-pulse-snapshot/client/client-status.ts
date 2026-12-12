/* eslint-disable @typescript-eslint/no-explicit-any */
import { worstPulseStatus } from "../../_shared/campaign-pulse.ts";
import { isCampaignOff } from "../../_shared/campaign-goal/delivery-status.ts";
import type { GoalClassification } from "./goal-classification.ts";

type ClientStatusInput = {
  goalMode: string;
  leadClassification: GoalClassification;
  ecommerceClassification: GoalClassification;
  campaignBreakdown: Array<any>;
  leadRecordCount: number;
  /** Open platform-stop alerts of the client: those stay critical. */
  stoppedCount?: number;
};

/** The flag of a client none of whose campaigns runs. */
export const NO_ACTIVE_CAMPAIGN_FLAG = "אין קמפיין פעיל";

/**
 * Every campaign of the client is paused, removed or ended (and no platform
 * stop is open): its spend and cost per lead are from before the pause, so
 * the client gets its own "inactive" bucket instead of red or yellow.
 */
export function hasNoActiveCampaign(input: ClientStatusInput): boolean {
  const campaigns = input.campaignBreakdown;
  return (
    campaigns.length > 0 &&
    !input.stoppedCount &&
    campaigns.every((campaign: any) =>
      isCampaignOff({ deliveryStatus: campaign.delivery_status }),
    )
  );
}

/** The client's overall status and the status of each goal it runs. */
export function clientStatusOf(input: ClientStatusInput) {
  const { goalMode, leadClassification, ecommerceClassification } = input;
  if (hasNoActiveCampaign(input)) {
    return {
      status: "inactive" as const,
      leadStatus: goalMode === "ecommerce" ? null : ("inactive" as const),
      ecommerceStatus: goalMode === "leads" ? null : ("inactive" as const),
    };
  }
  const campaignBreakdown = input.campaignBreakdown;
  const leadStatus =
    goalMode === "ecommerce" ? null : leadClassification.status;
  const ecommerceStatus =
    goalMode === "leads" ? null : ecommerceClassification.status;
  const legacyStatus =
    goalMode === "hybrid"
      ? worstPulseStatus(
          leadClassification.status,
          ecommerceClassification.status,
        )
      : goalMode === "ecommerce"
        ? ecommerceClassification.status
        : leadClassification.status;
  const campaignStatus = campaignBreakdown.reduce(
    (current: any, campaign: any) => worstPulseStatus(current, campaign.status),
    "healthy",
  );
  const status = campaignBreakdown.length
    ? worstPulseStatus(
        legacyStatus === "critical" && input.leadRecordCount === 0
          ? "healthy"
          : legacyStatus,
        campaignStatus,
      )
    : legacyStatus;
  return { status, leadStatus, ecommerceStatus };
}

/** The client's flags (goal flags, then unhealthy campaigns) and stale platforms. */
export function clientFlagsOf(input: ClientStatusInput) {
  const { goalMode, leadClassification, ecommerceClassification } = input;
  const stalePlatforms = Array.from(
    new Set([
      ...leadClassification.stalePlatforms,
      ...ecommerceClassification.stalePlatforms,
    ]),
  );
  if (hasNoActiveCampaign(input)) {
    return { flags: [NO_ACTIVE_CAMPAIGN_FLAG], stalePlatforms };
  }
  const flags = Array.from(
    new Set([
      ...(goalMode !== "ecommerce" ? leadClassification.flags : []),
      ...(goalMode !== "leads" ? ecommerceClassification.flags : []),
      ...input.campaignBreakdown
        .filter((campaign: any) => campaign.status !== "healthy")
        .map(
          (campaign: any) =>
            `${campaign.campaign_name}: ${campaign.status_reason}`,
        ),
    ]),
  );
  return { flags, stalePlatforms };
}
