import type { Dispatch, SetStateAction } from "react";
import type { DragEndEvent } from "@dnd-kit/core";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";

import type { Task } from "../taskTypes";
import type { CalendarEvent } from "./boardTypes";
import { moveCalendarEvent, reorderWithinSlot } from "./boardDropMoves";
import type { CalendarEventChange } from "./useCalendarEventMutations";
import type { DueDateChange } from "./useTaskScheduleMutations";

export interface BoardDragDeps {
  localTasks: Array<Task>;
  calendarEvents: Array<CalendarEvent>;
  setLocalTasks: Dispatch<SetStateAction<Array<Task>>>;
  updateDueDate: (change: DueDateChange) => void;
  updateSortOrder: (updates: Array<{ id: string; sort_order: number }>) => void;
  updateCalendarEvent: (change: CalendarEventChange) => void;
}

/**
 * Applies a drop: on the backlog clears the date, a calendar event moves to
 * its new slot, a task on a task reorders the slot, and a task on a day or a
 * `<date>_<time>` slot gets that date and time. Task changes show at once.
 */
export function handleBoardDragEnd(event: DragEndEvent, deps: BoardDragDeps) {
  const { active, over } = event;
  if (!over || active.id === over.id) {
    return;
  }

  const activeId = active.id as string;
  const dropTarget = over.id as string;

  if (dropTarget === "backlog") {
    moveTaskToBacklog(activeId, deps);
    return;
  }

  if (activeId.startsWith("calendar-event-")) {
    moveCalendarEvent(
      activeId.replace("calendar-event-", ""),
      dropTarget,
      deps,
    );
    return;
  }

  const draggedTask = deps.localTasks.find((t) => t.id === activeId);
  if (!draggedTask) {
    return;
  }

  const targetTask = deps.localTasks.find((t) => t.id === dropTarget);
  if (targetTask) {
    reorderWithinSlot(draggedTask, targetTask, deps);
    return;
  }

  rescheduleTask(draggedTask, dropTarget, deps);
}

/** Clears the task's date and time. */
function moveTaskToBacklog(taskId: string, deps: BoardDragDeps) {
  const draggedTask = deps.localTasks.find((t) => t.id === taskId);
  if (!draggedTask) {
    return;
  }

  deps.setLocalTasks((prev) =>
    prev.map((t) =>
      t.id === taskId ? { ...t, due_date: null, due_time: null } : t,
    ),
  );
  deps.updateDueDate({
    taskId,
    newDate: null,
    newTime: null,
    title: draggedTask.title,
    googleCalendarEventId: draggedTask.google_calendar_event_id,
  });
  toast.success("המשימה הועברה לרשימת המשימות");
}

/** Gives the task the dropped day, or the day and time of a timed slot. */
function rescheduleTask(
  draggedTask: Task,
  dropTarget: string,
  deps: BoardDragDeps,
) {
  const taskId = draggedTask.id;
  const timed = dropTarget.includes("_");
  try {
    const [dateStr, time] = timed ? dropTarget.split("_") : [dropTarget, null];
    const newDate = format(parseISO(dateStr), "yyyy-MM-dd");
    const newTime = timed ? time + ":00" : null;

    deps.setLocalTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, due_date: newDate, due_time: newTime } : t,
      ),
    );
    deps.updateDueDate(
      timed
        ? {
            taskId,
            newDate,
            newTime,
            title: draggedTask.title,
            googleCalendarEventId: draggedTask.google_calendar_event_id,
            durationMinutes: draggedTask.duration_minutes,
          }
        : { taskId, newDate, newTime: null },
    );
  } catch {
    // Invalid date, ignore
  }
}
