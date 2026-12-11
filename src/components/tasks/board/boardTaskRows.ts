import { supabase } from "@/integrations/supabase/client";
import {
  buildTasksBoardScopeOrFilter,
  type TasksBoardScope,
} from "@/lib/taskBoardAgency";
import { chunkIds, type MineTaskIdentity } from "@/lib/taskFilters";

import type { TaskFilterState } from "../TaskFiltersDialog";
import type { Task } from "../taskTypes";
import {
  applyBoardFilters,
  applyCampaignerScope,
  TASK_BOARD_SELECT,
} from "./boardTaskQuery";

/** Ids of the tasks the given campaigners collaborate on. */
export async function fetchCollaboratorTaskIds(
  campaignerIds: Array<string>,
): Promise<Array<string>> {
  if (campaignerIds.length === 0) {
    return [];
  }
  const { data: collabRows } = await supabase
    .from("task_collaborators")
    .select("task_id")
    .in("campaigner_id", campaignerIds);
  return Array.from(new Set((collabRows || []).map((row) => row.task_id)));
}

/**
 * Collaborator tasks the main query missed, fetched by id in chunks — hundreds
 * of UUIDs in one `.or()` make PostgREST answer 400 and the board never loads.
 */
export async function fetchMissingCollaboratorTasks(input: {
  taskIds: Array<string>;
  boardScope: TasksBoardScope;
  dueOr: string;
  filters: TaskFilterState;
}): Promise<Array<Task>> {
  let rows: Array<Task> = [];
  for (const chunk of chunkIds(input.taskIds)) {
    const extraQuery = applyBoardFilters(
      supabase
        .from("tasks")
        .select(TASK_BOARD_SELECT)
        .in("id", chunk)
        .or(buildTasksBoardScopeOrFilter(input.boardScope))
        .or(input.dueOr),
      input.filters,
    );
    const { data: extra, error: extraError } = await extraQuery;
    if (extraError) {
      throw extraError;
    }
    rows = rows.concat((extra || []) as Array<Task>);
  }
  return rows;
}

/** Every open recurring task in scope, for the "show all recurring" filter. */
export async function fetchOpenRecurringTasks(input: {
  boardScope: TasksBoardScope;
  filters: TaskFilterState;
  campaignerFilter: string;
  mineIdentity: MineTaskIdentity | undefined;
}): Promise<Array<Task>> {
  let recurringQuery = supabase
    .from("tasks")
    .select(TASK_BOARD_SELECT)
    .or(buildTasksBoardScopeOrFilter(input.boardScope))
    .not("recurrence_frequency", "is", null)
    .neq("status", "done");
  recurringQuery = applyBoardFilters(recurringQuery, input.filters);
  recurringQuery = applyCampaignerScope(
    recurringQuery,
    input.campaignerFilter,
    input.mineIdentity,
  ).query;
  const { data: recurringExtra, error: recurringError } = await recurringQuery;
  if (recurringError) {
    throw recurringError;
  }
  return (recurringExtra || []) as Array<Task>;
}

/** Keeps the first row of each task id. */
export function dedupeTasksById(rows: Array<Task>): Array<Task> {
  const seen = new Set<string>();
  return rows.filter((task) => {
    if (seen.has(task.id)) {
      return false;
    }
    seen.add(task.id);
    return true;
  });
}

/** Adds each task creator's name from their profile. */
export async function attachCreatorNames(
  rows: Array<Task>,
): Promise<Array<Task>> {
  const creatorIds = Array.from(
    new Set(
      rows
        .map((task) => task.created_by)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  if (creatorIds.length === 0) {
    return rows;
  }

  const { data: creators } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", creatorIds);
  const creatorNames = new Map(
    (creators || []).map((creator) => [creator.id, creator.full_name]),
  );
  return rows.map((task) => ({
    ...task,
    creator_name: task.created_by
      ? creatorNames.get(task.created_by) || null
      : null,
  }));
}
