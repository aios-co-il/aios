import { CalendarDays } from "lucide-react";

import { Button } from "@/components/ui/button";

import { TasksChatSearchInput, TasksChatView } from "../TasksChatView";
import { BoardFilterButton } from "./BoardFilterButton";
import type { BoardViewProps } from "./boardViewProps";

/** The chat view: the task list beside the selected task's conversation. */
export function BoardChatView({
  board,
  mutations,
  actions,
  groups,
}: BoardViewProps) {
  const { setFilters } = board;
  return (
    <>
      <div className="flex flex-col md:hidden gap-2 shrink-0">
        <div className="flex items-center gap-2 justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-xl font-bold shrink-0">משימות</h1>
            <TasksChatSearchInput
              value={board.chatListSearch}
              onChange={board.setChatListSearch}
              className="w-[140px] min-w-0 flex-1"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <BoardFilterButton
              activeFiltersCount={groups.activeFiltersCount}
              onClick={() => actions.openFiltersDialog(true)}
              className="relative h-9 w-9"
              badgeClassName="absolute -top-1 -right-1 h-4 w-4 p-0 justify-center text-[10px]"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => board.setViewMode("weekly")}
              aria-label="תצוגת יומן"
              title="יומן"
            >
              <CalendarDays className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>
      <div className="flex-1 min-h-0 h-full">
        <TasksChatView
          tasks={board.tasks}
          selectedTaskId={board.selectedTask?.id ?? null}
          onSelectTask={(task) => {
            board.setSelectedTask(task);
            if (!task) {
              actions.clearLinkedTaskParam();
            }
          }}
          onToggleComplete={actions.toggleComplete}
          onDelete={(taskId, googleCalendarEventId) =>
            mutations.deleteTask.mutate({ taskId, googleCalendarEventId })
          }
          onMoveToBacklog={actions.moveSelectedToBacklog}
          onAddTask={actions.addFromBacklog}
          isLoading={
            board.isLoading ||
            mutations.addTask.isPending ||
            !board.canQuickAddTask
          }
          clientsList={board.clientsList}
          campaignersList={board.campaignersList}
          defaultCampaignerId={board.primaryCampaignerId}
          openClosedFilter={board.filters.openClosed}
          onOpenClosedFilterChange={(openClosed) =>
            setFilters((prev) => ({ ...prev, openClosed }))
          }
          showAllRecurring={board.filters.showAllRecurring}
          onShowAllRecurringChange={(showAllRecurring) =>
            setFilters((prev) => ({ ...prev, showAllRecurring }))
          }
          listSearch={board.chatListSearch}
          onListSearchChange={board.setChatListSearch}
          hideListSearch
        />
      </div>
    </>
  );
}
