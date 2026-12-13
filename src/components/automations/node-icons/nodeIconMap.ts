import { Zap } from "lucide-react";
import type { NodeIconConfig } from "./types";
import { TRIGGER_PEOPLE_ICONS } from "./triggerPeopleIcons";
import { TRIGGER_EVENT_ICONS } from "./triggerEventIcons";
import { TRIGGER_INTEGRATION_ICONS } from "./triggerIntegrationIcons";
import { ACTION_MESSAGE_ICONS } from "./actionMessageIcons";
import { ACTION_CRM_ICONS } from "./actionCrmIcons";
import { FLOW_LOGIC_ICONS } from "./flowLogicIcons";

/** Every step's icon by action_type or step_type; later sections win on a clash. */
export const NODE_ICON_MAP: Record<string, NodeIconConfig> = {
  ...TRIGGER_PEOPLE_ICONS,
  ...TRIGGER_EVENT_ICONS,
  ...TRIGGER_INTEGRATION_ICONS,
  ...ACTION_MESSAGE_ICONS,
  ...ACTION_CRM_ICONS,
  ...FLOW_LOGIC_ICONS,
};

/**
 * Get icon config for a node.
 * Priority: action_type → step_type → default
 */
export function getNodeIconConfig(
  stepType: string,
  actionType?: string | null,
): NodeIconConfig {
  if (actionType && NODE_ICON_MAP[actionType]) {
    return NODE_ICON_MAP[actionType];
  }
  if (stepType && NODE_ICON_MAP[stepType]) {
    return NODE_ICON_MAP[stepType];
  }
  // Default fallback
  return {
    icon: Zap,
    color: "#64748b",
    bgColor: "rgba(100,116,139,0.12)",
    borderColor: "rgba(100,116,139,0.35)",
    category: "flow_logic",
  };
}
