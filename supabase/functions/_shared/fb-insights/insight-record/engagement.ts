import type { GraphInsight } from "../types.ts";
import type { InsightActions } from "./action-counts.ts";

/** Messaging, video, engagement and link-click counts of one row. */
export type EngagementCounts = {
  hasMessagingSignal: boolean;
  conversations: number;
  videoViews: number;
  postEngagements: number;
  linkClicks: number;
};

const MESSAGING_ACTION_TYPES = [
  "onsite_conversion.messaging_conversation_started_7d",
  "messaging_conversation_started_7d",
  "onsite_conversion.messaging_first_reply",
  "messaging_first_reply",
];

/** Each count is the largest of the action types Meta reports it under. */
export function engagementCounts(
  insight: GraphInsight,
  { actionTypeSet, sumByTypes }: InsightActions,
): EngagementCounts {
  return {
    hasMessagingSignal: MESSAGING_ACTION_TYPES.some((type) =>
      actionTypeSet.has(type),
    ),
    conversations: Math.max(
      0,
      ...MESSAGING_ACTION_TYPES.map((type) => sumByTypes([type])),
    ),
    videoViews: Math.max(
      sumByTypes(["video_view"]),
      sumByTypes(["video_thruplay_watched_actions"]),
    ),
    postEngagements: Math.max(
      sumByTypes(["post_engagement"]),
      sumByTypes(["page_engagement"]),
    ),
    linkClicks: Math.max(
      sumByTypes(["link_click"]),
      parseInt(insight.inline_link_clicks ?? "") || 0,
    ),
  };
}
