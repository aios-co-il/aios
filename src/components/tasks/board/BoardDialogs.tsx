import { useQueryClient } from "@tanstack/react-query";

import { CalendarEventEditDialog } from "../CalendarEventEditDialog";
import { TaskDetailDialog } from "../detail/TaskDetailDialog";
import { TaskFiltersDialog } from "../TaskFiltersDialog";
import { BoardToolbarFilters } from "./BoardToolbarFilters";
import type { BoardViewProps } from "./boardViewProps";
import { createTaskFromCalendarEvent } from "./createTaskFromCalendarEvent";
import { QuickAddSlotDialog } from "./QuickAddSlotDialog";

/** The task, calendar event, filters and quick-add dialogs of the board. */
export function BoardDialogs({
  board,
  mutations,
  actions,
}: Omit<BoardViewProps, "groups">) {
  const queryClient = useQueryClient();
  const { selectedTask } = board;
  const { updateCalendarEvent, deleteCalendarEvent } = mutations;
  return (
    <>
      {/* Task Detail Dialog — calendar views only; chat view embeds the panel */}
      {board.viewMode !== "chat" && (
        <TaskDetailDialog
          task={selectedTask}
          open={board.dialogOpen}
          onOpenChange={(open) => {
            board.setDialogOpen(open);
            if (!open) {
              actions.clearLinkedTaskParam();
            }
          }}
          onDelete={(taskId) =>
            mutations.deleteTask.mutate({
              taskId,
              googleCalendarEventId: selectedTask?.google_calendar_event_id,
            })
          }
          onMoveToBacklog={actions.moveSelectedToBacklog}
        />
      )}

      <CalendarEventEditDialog
        event={board.selectedCalendarEvent}
        open={board.calendarEventDialogOpen}
        onOpenChange={board.setCalendarEventDialogOpen}
        onSave={(eventId, data) => {
          updateCalendarEvent.mutate({
            eventId,
            summary: data.summary,
            description: data.description,
            start: data.start,
            end: data.end,
          });
        }}
        onDelete={(eventId) => deleteCalendarEvent.mutate(eventId)}
        onCreateTask={(data) =>
          createTaskFromCalendarEvent(data, board, queryClient)
        }
        isLoading={
          updateCalendarEvent.isPending || deleteCalendarEvent.isPending
        }
      />

      <TaskFiltersDialog
        open={board.filtersDialogOpen}
        onOpenChange={board.setFiltersDialogOpen}
        currentFilters={board.filters}
        onApply={(next) => board.setFilters(next)}
        toolbarFilters={
          board.filtersIncludeToolbar ? (
            <BoardToolbarFilters
              board={board}
              actions={actions}
              layout="stacked"
            />
          ) : undefined
        }
      />

      {/* Quick Add Task Dialog (double-click on slot) */}
      <QuickAddSlotDialog
        board={board}
        mutations={mutations}
        actions={actions}
      />
    </>
  );
}
