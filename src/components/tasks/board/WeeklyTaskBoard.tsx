import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useSearchParams } from "react-router-dom";
import { startOfDay } from "date-fns";

import { cn } from "@/lib/utils";

import { TasksCalendarNotice } from "../TasksCalendarNotice";
import { TasksChatSearchInput } from "../TasksChatView";
import { TasksSidePanel } from "../TasksSidePanel";
import { TasksSummaryList } from "../TasksSummaryList";
import { summarizeTasks } from "../taskSummary";
import { BoardChatView } from "./BoardChatView";
import { weekDaysFrom } from "./boardDates";
import { BoardDesktopView } from "./BoardDesktopView";
import { BoardDialogs } from "./BoardDialogs";
import { BoardMobileView } from "./BoardMobileView";
import { BoardToolbarFilters } from "./BoardToolbarFilters";
import type { BoardViewProps } from "./boardViewProps";
import {
  countActiveTaskFilters,
  partitionBoardTasks,
} from "./partitionBoardTasks";
import { useBoardActions } from "./useBoardActions";
import { useBoardMutations } from "./useBoardMutations";
import { useWeeklyTaskBoard } from "./useWeeklyTaskBoard";

/** The tasks module: chat, daily, weekly and monthly views of the team's tasks. */
export function WeeklyTaskBoard() {
  const [searchParams] = useSearchParams();
  const board = useWeeklyTaskBoard(searchParams.get("task"));
  const mutations = useBoardMutations(board);
  const actions = useBoardActions(board, mutations);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 300, tolerance: 8 },
    }),
  );

  const today = startOfDay(new Date());
  const groups = {
    ...partitionBoardTasks({
      tasks: board.tasks,
      today,
      currentDate: board.currentDate,
      dateRange: board.dateRange,
      showAllRecurring: board.filters.showAllRecurring,
    }),
    weekDays: weekDaysFrom(board.currentDate),
    activeFiltersCount: countActiveTaskFilters(board.filters),
  };
  const viewProps: BoardViewProps = { board, mutations, actions, groups };
  const activeTask = board.activeTaskId
    ? board.tasks.find((t) => t.id === board.activeTaskId)
    : null;
  const showCalendarNotice =
    board.viewMode !== "chat" &&
    Boolean(board.calendarStatus) &&
    !board.calendarConnected;

  return (
    // Desktop: the board fills the module and the side panel sits at its left.
    <div className="flex h-full min-h-0 gap-3">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {board.isViewingAs && (
          <div className="mb-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning-foreground">
            מציג משימות של <strong>{board.viewAsUserName}</strong> בלבד (שלי
            בלבד)
          </div>
        )}
        <div
          className={cn(
            "mb-3 flex shrink-0 flex-col gap-3",
            !showCalendarNotice && "md:mb-0",
          )}
        >
          {showCalendarNotice && (
            <TasksCalendarNotice
              connecting={board.connectingCalendar}
              onConnect={() => void board.handleConnectCalendar()}
            />
          )}
        </div>

        {/* Board with Overdue Panel */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {board.viewMode === "chat" ? (
            <BoardChatView {...viewProps} />
          ) : (
            <DndContext
              sensors={sensors}
              onDragStart={actions.dragStart}
              onDragEnd={actions.dragEnd}
            >
              <BoardMobileView {...viewProps} />
              <BoardDesktopView {...viewProps} />
              <DragOverlay>
                {activeTask ? (
                  <div className="rounded-xl border border-s-4 border-s-brand-accent bg-card px-3 py-2 shadow-elevation-2">
                    <p className="text-sm font-semibold">{activeTask.title}</p>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          )}
        </div>

        <BoardDialogs board={board} mutations={mutations} actions={actions} />
      </div>
      <TasksSidePanel
        viewMode={board.viewMode}
        onViewModeChange={actions.changeViewMode}
        currentDate={board.currentDate}
        onPrev={actions.goToPrev}
        onNext={actions.goToNext}
        onToday={actions.goToToday}
        chatSearch={
          <TasksChatSearchInput
            value={board.chatListSearch}
            onChange={board.setChatListSearch}
            className="w-full"
          />
        }
        toolbarFilters={
          <BoardToolbarFilters
            board={board}
            actions={actions}
            layout="stacked"
          />
        }
        activeFiltersCount={groups.activeFiltersCount}
        onOpenFilters={() => actions.openFiltersDialog(false)}
        summary={
          <TasksSummaryList
            summary={summarizeTasks({
              tasks: board.tasks,
              backlogTasks: groups.backlogTasks,
              today,
            })}
          />
        }
        calendar={{
          connected: board.calendarConnected,
          syncing: mutations.syncToCalendar.isPending,
          connecting: board.connectingCalendar,
          onSync: () => mutations.syncToCalendar.mutate(),
          onConnect: () => void board.handleConnectCalendar(),
        }}
      />
    </div>
  );
}
