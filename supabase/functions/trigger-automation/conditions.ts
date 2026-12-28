import {
  readStatusFilters,
  statusFiltersMatch,
} from "../_shared/automation-status/filters.ts";
import type {
  TriggerConfig,
  TriggerEvent,
} from "./flow/trigger-match/types.ts";

/** Match legacy conditions, including arbitrary payload fields. */
export function checkConditions(
  conditions: TriggerConfig & Record<string, unknown>,
  data: TriggerEvent & Record<string, unknown>,
  triggerType?: string,
): boolean {
  try {
    for (const [key, value] of Object.entries(conditions)) {
      if (key === "status_kind") {
        continue;
      }
      if (key === "new_statuses" || key === "new_status") {
        if (
          triggerType &&
          triggerType !== "lead_status_changed" &&
          triggerType !== "task_status_changed" &&
          triggerType !== "client_status_changed" &&
          triggerType !== "onboarding_status_changed"
        ) {
          continue;
        }
        if (!statusFiltersMatch(readStatusFilters(conditions), data)) {
          return false;
        }
      }
      // WhatsApp message received trigger conditions
      else if (triggerType === "whatsapp_message_received") {
        if (key === "source_filter") {
          // Handle source_filter logic here
          if (value === "group" && !data.group_id) {
            return false;
          }
          if (value === "all_groups" && !data.group_id) {
            return false;
          }
          if (value === "all_groups_except") {
            if (!data.group_id) {
              return false;
            }
            const excludedIds = conditions.excluded_group_ids || [];
            if (excludedIds.length > 0 && excludedIds.includes(data.group_id)) {
              return false;
            }
          }
          if (value === "multiple_groups") {
            if (!data.group_id) {
              return false;
            }
            const selectedIds = conditions.selected_group_ids || [];
            if (
              selectedIds.length > 0 &&
              !selectedIds.includes(data.group_id)
            ) {
              return false;
            }
          }
          if (value === "private" && data.group_id) {
            return false;
          }
          continue;
        }
        if (key === "selected_group_ids" || key === "excluded_group_ids") {
          // Already handled by source_filter above
          continue;
        }
        if (key === "group_id" && value) {
          if (data.group_id !== value) {
            return false;
          }
        }
        if (key === "keyword" && value) {
          const keyword = String(value).toLowerCase();
          const msgText = (data.message_text || "").toLowerCase();
          if (!msgText.includes(keyword)) {
            return false;
          }
        }
        if (key === "tag_id" && value) {
          const contactTags = data.tags || [];
          if (!contactTags.includes(value)) {
            return false;
          }
        }
        if (key === "connection_user_id" && value) {
          if (data.connection_user_id !== value) {
            return false;
          }
        }
      } else if (data[key] !== value) {
        return false;
      }
    }
    return true;
  } catch (error) {
    console.error("Error checking conditions:", error);
    return false;
  }
}
