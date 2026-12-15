import type { DragEndEvent } from "@dnd-kit/core";
import { describe, expect, test, vi } from "vitest";

import type { Task } from "../taskTypes";
import { handleBoardDragEnd, type BoardDragDeps } from "./boardDragEnd";

function task(
  id: string,
  due_date: string | null,
  due_time: string | null,
  sort_order = 0,
): Task {
  return {
    id,
    title: id,
    notes: null,
    status: "open",
    priority: 5,
    due_date,
    due_time,
    sort_order,
    client_id: null,
    lead_id: null,
    agency_id: null,
    campaigner_id: null,
    tenant_id: null,
  };
}

function drop(activeId: string, overId: string): DragEndEvent {
  return {
    active: { id: activeId },
    over: { id: overId },
  } as unknown as DragEndEvent;
}

function deps(localTasks: Array<Task>): BoardDragDeps {
  return {
    localTasks,
    calendarEvents: [
      {
        id: "ev",
        title: "ev",
        start: "2026-12-11T10:00:00Z",
        end: "2026-12-11T11:00:00Z",
      },
    ],
    setLocalTasks: vi.fn(),
    updateDueDate: vi.fn(),
    updateSortOrder: vi.fn(),
    updateCalendarEvent: vi.fn(),
  };
}

describe("handleBoardDragEnd", () => {
  test("a drop on a timed slot sets the date and time", () => {
    const d = deps([task("a", null, null)]);

    handleBoardDragEnd(drop("a", "2026-12-14_09:30"), d);

    expect(d.updateDueDate).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: "a",
        newDate: "2026-12-14",
        newTime: "09:30:00",
      }),
    );
  });

  test("a drop on a day clears the time, and on the backlog clears both", () => {
    const d = deps([task("a", "2026-12-14", "09:30:00")]);

    handleBoardDragEnd(drop("a", "2026-12-15"), d);
    handleBoardDragEnd(drop("a", "backlog"), d);

    expect(d.updateDueDate).toHaveBeenNthCalledWith(1, {
      taskId: "a",
      newDate: "2026-12-15",
      newTime: null,
    });
    expect(d.updateDueDate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ newDate: null, newTime: null }),
    );
  });

  test("a task dropped on a task of its slot reorders the slot", () => {
    const d = deps([
      task("a", "2026-12-14", "09:00:00", 0),
      task("b", "2026-12-14", "09:00:00", 1),
    ]);

    handleBoardDragEnd(drop("a", "b"), d);

    expect(d.updateSortOrder).toHaveBeenCalledWith([
      { id: "b", sort_order: 0 },
      { id: "a", sort_order: 1 },
    ]);
  });

  test("a calendar event keeps its duration in the new slot", () => {
    const d = deps([]);

    handleBoardDragEnd(drop("calendar-event-ev", "2026-12-14_09:00"), d);

    const change = vi.mocked(d.updateCalendarEvent).mock.calls[0][0];
    expect(
      new Date(change.end).getTime() - new Date(change.start).getTime(),
    ).toBe(60 * 60 * 1000);
  });
});
