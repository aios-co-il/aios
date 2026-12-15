import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { useSearchParams } from "react-router-dom";
import { startOfDay } from "date-fns";
import { toast } from "sonner";

import { writeTasksFilterPreset } from "@/lib/taskFilters";

import type { TaskFilterState } from "../TaskFiltersDialog";
import type { QuickTaskPayload } from "../QuickTaskInput";
import type { Task } from "../taskTypes";
import { shiftBoardDate } from "./boardDates";
import { handleBoardDragEnd } from "./boardDragEnd";
import type { BoardMutations } from "./useBoardMutations";
import type { WeeklyBoardData } from "./useWeeklyTaskBoard";
import type { ViewMode } from "./viewMode";

/** The board's event handlers. */
export function useBoardActions(
  board: WeeklyBoardData,
  mutations: BoardMutations,
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addTask, updateDueDate } = mutations;

  /** Drops `?task=` once the linked task is closed. */
  function clearLinkedTaskParam() {
    if (!searchParams.get("task")) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete("task");
    setSearchParams(next, { replace: true });
  }

  return {
    clearLinkedTaskParam,
    openTask: (task: Task) => {
      board.setSelectedTask(task);
      board.setDialogOpen(true);
    },
    toggleComplete: (taskId: string, completed: boolean) =>
      mutations.toggleComplete.mutate({ taskId, completed }),
    moveSelectedToBacklog: (taskId: string) => {
      board.setLocalTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, due_date: null, due_time: null } : t,
        ),
      );
      updateDueDate.mutate({
        taskId,
        newDate: null,
        newTime: null,
        title: board.selectedTask?.title,
        googleCalendarEventId: board.selectedTask?.google_calendar_event_id,
      });
      toast.success("המשימה הועברה לרשימת המשימות");
    },
    addFromBacklog: (payload: QuickTaskPayload) => {
      if (!board.canQuickAddTask) {
        toast.error("המערכת עדיין נטענת, נסי שוב בעוד רגע");
        return;
      }
      addTask.mutate({
        title: payload.title,
        date: payload.executionDate
          ? new Date(`${payload.executionDate}T12:00:00`)
          : null,
        time: payload.executionTime?.substring(0, 5),
        clientId: payload.clientId,
        campaignerId: payload.campaignerId,
        selfReminderAt: payload.selfReminderAt,
        targetDate: payload.targetDate,
        recurrenceFrequency: payload.recurrenceFrequency,
        recurrenceWeekday: payload.recurrenceWeekday,
        recurrenceMonthday: payload.recurrenceMonthday,
        collaboratorIds: payload.collaboratorIds,
      });
    },
    dragStart: (event: DragStartEvent) =>
      board.setActiveTaskId(event.active.id as string),
    dragEnd: (event: DragEndEvent) => {
      board.setActiveTaskId(null);
      handleBoardDragEnd(event, {
        localTasks: board.localTasks,
        calendarEvents: board.calendarEvents,
        setLocalTasks: board.setLocalTasks,
        updateDueDate: updateDueDate.mutate,
        updateSortOrder: mutations.updateSortOrder.mutate,
        updateCalendarEvent: mutations.updateCalendarEvent.mutate,
      });
    },
    openFiltersDialog: (includeToolbar: boolean) => {
      board.setFiltersIncludeToolbar(includeToolbar);
      board.setFiltersDialogOpen(true);
    },
    saveFilterPreset: (next?: TaskFilterState) => {
      if (!board.user?.id || board.isViewingAs) {
        toast.error("אי אפשר לשמור ברירת מחדל במצב צפייה כמשתמש אחר");
        return;
      }
      writeTasksFilterPreset(
        board.user.id,
        next && "campaignerId" in next ? next : board.filters,
      );
      toast.success("ברירת המחדל נשמרה");
    },
    goToToday: () => board.setCurrentDate(startOfDay(new Date())),
    goToPrev: () =>
      board.setCurrentDate((prev) => shiftBoardDate(board.viewMode, prev, -1)),
    goToNext: () =>
      board.setCurrentDate((prev) => shiftBoardDate(board.viewMode, prev, 1)),
    changeViewMode: (value: string) => {
      if (value) {
        board.setViewMode(value as ViewMode);
        if (value === "chat") {
          board.setMobileCalendarOpen(false);
        }
      }
    },
    openDay: (date: Date) => {
      board.setCurrentDate(date);
      board.setViewMode("daily");
    },
    // Double-click on a time slot opens the quick-add dialog.
    openQuickAdd: (date: Date, time: string) => {
      board.setQuickAddSlot({ date, time });
      board.setQuickAddTitle("");
    },
    submitQuickAdd: (e: React.FormEvent) => {
      e.preventDefault();
      if (board.quickAddTitle.trim() && board.quickAddSlot) {
        addTask.mutate({
          title: board.quickAddTitle.trim(),
          date: board.quickAddSlot.date,
          time: board.quickAddSlot.time,
        });
        board.setQuickAddSlot(null);
        board.setQuickAddTitle("");
      }
    },
  };
}

export type BoardActions = ReturnType<typeof useBoardActions>;
