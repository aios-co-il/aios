import { arrayMove } from "@dnd-kit/sortable";
import { parseISO } from "date-fns";

import type { Task } from "../taskTypes";
import type { BoardDragDeps } from "./boardDragEnd";

export /** Moves a calendar event to a timed slot, keeping its duration. */
function moveCalendarEvent(
  eventId: string,
  dropTarget: string,
  deps: BoardDragDeps,
) {
  const draggedEvent = deps.calendarEvents.find((e) => e.id === eventId);
  if (!draggedEvent || !dropTarget.includes("_")) {
    return;
  }

  const [dateStr, time] = dropTarget.split("_");
  try {
    const parsedDate = parseISO(dateStr);
    const durationMs =
      new Date(draggedEvent.end).getTime() -
      new Date(draggedEvent.start).getTime();
    const [hours, minutes] = time.split(":").map(Number);
    const newStart = new Date(parsedDate);
    newStart.setHours(hours, minutes, 0, 0);
    const newEnd = new Date(newStart.getTime() + durationMs);

    deps.updateCalendarEvent({
      eventId,
      start: newStart.toISOString(),
      end: newEnd.toISOString(),
    });
  } catch {
    // Invalid format
  }
}

export /** Reorders two tasks of the same day and time slot. */
function reorderWithinSlot(
  draggedTask: Task,
  targetTask: Task,
  deps: BoardDragDeps,
) {
  if (
    draggedTask.due_date !== targetTask.due_date ||
    draggedTask.due_time !== targetTask.due_time
  ) {
    return;
  }
  const containerTasks = deps.localTasks
    .filter(
      (t) =>
        t.due_date === draggedTask.due_date &&
        t.due_time === draggedTask.due_time,
    )
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

  const oldIndex = containerTasks.findIndex((t) => t.id === draggedTask.id);
  const newIndex = containerTasks.findIndex((t) => t.id === targetTask.id);
  if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
    return;
  }

  const updates = arrayMove(containerTasks, oldIndex, newIndex).map(
    (t, idx) => ({
      id: t.id,
      sort_order: idx,
    }),
  );
  deps.setLocalTasks((prev) => {
    const updated = [...prev];
    updates.forEach((u) => {
      const idx = updated.findIndex((t) => t.id === u.id);
      if (idx !== -1) {
        updated[idx] = { ...updated[idx], sort_order: u.sort_order };
      }
    });
    return updated;
  });
  deps.updateSortOrder(updates);
}
