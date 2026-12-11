import { format, startOfDay } from "date-fns";

import {
  isRecurringBoardTask,
  recurringTaskBelongsInBacklog,
  shouldShowRecurringTaskOnBoard,
} from "@/lib/recurringTaskBoardFilter";
import { isTaskOverdue } from "@/lib/taskDeadline";
import { isMineQueueFilter } from "@/lib/taskFilters";
import { taskAppearsOnTimeGrid } from "@/lib/taskBoardQuery";

import { defaultTaskFilters, type TaskFilterState } from "../TaskFiltersDialog";
import type { Task } from "../taskTypes";
import type { BoardDateRange } from "./boardDates";
import type { CalendarEvent } from "./boardTypes";

/**
 * Splits the board's tasks: the backlog (overdue, unscheduled or untimed),
 * the timed tasks of the visible range, and the tasks of the current day.
 */
export function partitionBoardTasks(input: {
  tasks: Array<Task>;
  today: Date;
  currentDate: Date;
  dateRange: BoardDateRange;
  showAllRecurring: boolean;
}) {
  const { tasks, today, currentDate, dateRange, showAllRecurring } = input;

  // Recurring tasks only appear in the backlog on their due day (not all week).
  const backlogTasks = tasks.filter((t) => {
    if (t.status === "done") {
      return false;
    }
    if (isRecurringBoardTask(t)) {
      return recurringTaskBelongsInBacklog(t, today, showAllRecurring);
    }
    if (isTaskOverdue(t, today)) {
      return true;
    }
    if (t.due_date === null) {
      return true;
    }
    if (!t.due_time) {
      return true;
    }
    return false;
  });

  // Current range tasks: only those with both due_date AND due_time in range
  const currentRangeTasks = tasks.filter((t) => {
    if (!shouldShowRecurringTaskOnBoard(t, { showAllRecurring, asOf: today })) {
      return false;
    }
    if (t.due_date === null) {
      return false;
    }
    if (!t.due_time) {
      return false;
    } // No time = goes to backlog
    const dueDate = new Date(t.due_date);
    if (dueDate < today && t.status !== "done") {
      return false;
    } // Overdue, show in backlog
    return dueDate >= dateRange.start && dueDate <= dateRange.end;
  });

  // For daily view - filter tasks for the specific day (include tasks with OR without time).
  // Completed tasks stay visible (strikethrough / muted) — do not hide on status=done.
  const dailyTasks = tasks.filter((t) => {
    if (!t.due_date) {
      return false;
    }
    if (
      !shouldShowRecurringTaskOnBoard(t, {
        showAllRecurring,
        asOf: startOfDay(currentDate),
      })
    ) {
      return false;
    }
    const dueDate = new Date(t.due_date);
    return format(dueDate, "yyyy-MM-dd") === format(currentDate, "yyyy-MM-dd");
  });

  return { backlogTasks, currentRangeTasks, dailyTasks };
}

/** How many filters differ from the defaults, for the filter button badge. */
export function countActiveTaskFilters(filters: TaskFilterState): number {
  return [
    filters.campaignerId !== defaultTaskFilters.campaignerId,
    filters.taskType !== "all",
    filters.association !== "all",
    filters.period !== "all",
    filters.relatedKind !== "all",
    filters.showAllRecurring,
  ].filter(Boolean).length;
}

/**
 * Calendar events to draw beside the tasks. An event a task on the timed grid
 * already shows is hidden, and the signed-in user's calendar is hidden while
 * viewing another campaigner's queue — "mine" and the user's own staff row
 * keep it.
 */
export function visibleCalendarEvents(input: {
  calendarEvents: Array<CalendarEvent>;
  tasks: Array<Task>;
  campaignerFilter: string;
  primaryCampaignerId: string | null;
  dateRange: BoardDateRange;
}): Array<CalendarEvent> {
  const { campaignerFilter } = input;
  const viewingOtherCampaigner =
    !!campaignerFilter &&
    !isMineQueueFilter(campaignerFilter) &&
    campaignerFilter !== "all" &&
    campaignerFilter !== "none" &&
    campaignerFilter !== input.primaryCampaignerId;
  if (viewingOtherCampaigner) {
    return [];
  }

  const gridToday = startOfDay(new Date());
  // Hide a Google event only when the linked task is actually on the timed grid.
  // Otherwise the event vanishes while the task sits in backlog / off-screen.
  const syncedEventIds = new Set(
    input.tasks
      .filter(
        (t) =>
          t.google_calendar_event_id &&
          taskAppearsOnTimeGrid(t, input.dateRange, gridToday),
      )
      .map((t) => t.google_calendar_event_id as string),
  );
  return input.calendarEvents.filter((event) => !syncedEventIds.has(event.id));
}
