/* eslint-disable @typescript-eslint/no-explicit-any */
import { worstPulseStatus } from "../../_shared/campaign-pulse.ts";
import type { GoalClassification } from "./goal-classification.ts";

type ClientStatusInput = {
  goalMode: string;
  leadClassification: GoalClassification;
  ecommerceClassification: GoalClassification;
  campaignBreakdown: Array<any>;
  leadRecordCount: number;
};

/** The client's overall status and the status of each goal it runs. */
export function clientStatusOf(input: ClientStatusInput) {
  const { goalMode, leadClassification, ecommerceClassification } = input;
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
  const stalePlatforms = Array.from(
    new Set([
      ...leadClassification.stalePlatforms,
      ...ecommerceClassification.stalePlatforms,
    ]),
  );
  return { flags, stalePlatforms };
}
