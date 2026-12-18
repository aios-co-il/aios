import { metaObjectiveGoal } from "../../meta-ads/campaign-objectives.ts";

/** What the campaign's objective says it is for. */
export type ObjectiveFlags = {
  isEcommerceObjective: boolean;
  isLeadObjective: boolean;
  isMessagingObjective: boolean;
  isTrafficObjective: boolean;
};

/** Flags of an upper-cased Meta objective, used for the result and type. */
export function objectiveFlags(objective: string): ObjectiveFlags {
  return {
    isEcommerceObjective: metaObjectiveGoal(objective) === "ecommerce",
    isLeadObjective: metaObjectiveGoal(objective) === "leads",
    isMessagingObjective: ["OUTCOME_ENGAGEMENT", "MESSAGES"].includes(
      objective,
    ),
    isTrafficObjective: ["OUTCOME_TRAFFIC", "LINK_CLICKS", "TRAFFIC"].includes(
      objective,
    ),
  };
}
