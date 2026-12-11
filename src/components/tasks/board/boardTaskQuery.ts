import { addDays, format, startOfDay } from "date-fns";

import { buildMineQueueOrFilter } from "@/lib/mineTaskIdentity";
import {
  buildChatTaskOrFilter,
  buildTaskDueDateOrFilter,
} from "@/lib/taskBoardQuery";
import { isMineQueueFilter, type MineTaskIdentity } from "@/lib/taskFilters";

import type { TaskFilterState } from "../TaskFiltersDialog";
import type { ViewMode } from "./viewMode";

export const TASK_BOARD_SELECT = `
          *,
          clients (name, agency_id),
          leads (company_name, contact_name),
          campaigners (full_name),
          task_updates (count),
          task_collaborators (count)
        `;

/**
 * The date clause: the current range OR overdue open OR unscheduled open (no
 * due_date). Historical done-undated and all-time untimed rows stay out —
 * they flooded the board after the target_date 400-fix made the query succeed.
 */
export function buildBoardDueOrFilter(input: {
  viewMode: ViewMode;
  today: string;
  rangeStart: string;
  rangeEnd: string;
  activitySince: string | undefined;
}): string {
  return input.viewMode === "chat"
    ? buildChatTaskOrFilter({
        today: input.today,
        doneSince:
          input.activitySince ??
          format(addDays(startOfDay(new Date()), -14), "yyyy-MM-dd"),
        activitySince: input.activitySince,
      })
    : buildTaskDueDateOrFilter({
        rangeStart: input.rangeStart,
        rangeEnd: input.rangeEnd,
        today: input.today,
      });
}

/**
 * Narrows a tasks query to the campaigner filter. `mineQueueEmpty` is true
 * when the "mine" queue has no assignment clause to add.
 */
export function applyCampaignerScope(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  campaignerFilter: string,
  mine: MineTaskIdentity | undefined,
) {
  if (isMineQueueFilter(campaignerFilter)) {
    const mode =
      campaignerFilter === "mine_assigned" ? "mine_assigned" : "mine";
    const queueOr = buildMineQueueOrFilter(mine!, mode);
    if (queueOr) {
      return { query: query.or(queueOr), mineQueueEmpty: false };
    }
    return { query, mineQueueEmpty: true };
  } else if (campaignerFilter === "none") {
    return { query: query.is("campaigner_id", null), mineQueueEmpty: false };
  } else if (campaignerFilter !== "all") {
    return {
      query: query.eq("campaigner_id", campaignerFilter),
      mineQueueEmpty: false,
    };
  }
  return { query, mineQueueEmpty: false };
}

/** Applies the task type, related entity and association filters. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyBoardFilters(q: any, filters: TaskFilterState) {
  if (filters.taskType !== "all") {
    q = q.eq(
      "task_type",
      filters.taskType as "campaign" | "collection" | "creative" | "other",
    );
  }
  if (filters.relatedKind === "client" && filters.relatedId) {
    q = q.eq("client_id", filters.relatedId);
  } else if (filters.relatedKind === "lead" && filters.relatedId) {
    q = q.eq("lead_id", filters.relatedId);
  } else if (filters.relatedKind === "none") {
    q = q.is("client_id", null).is("lead_id", null);
  } else if (filters.association === "clients") {
    q = q.not("client_id", "is", null);
  } else if (filters.association === "leads") {
    q = q.not("lead_id", "is", null);
  } else if (filters.association === "general") {
    q = q.is("client_id", null).is("lead_id", null);
  } else if (filters.association === "unassigned") {
    q = q.is("client_id", null);
  }
  return q;
}
