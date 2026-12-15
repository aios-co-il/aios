import { useSearchParams } from "react-router-dom";
import { startOfDay } from "date-fns";

import { cn } from "@/lib/utils";

import { TasksCalendarNotice } from "../TasksCalendarNotice";
import { TasksSummaryList } from "../TasksSummaryList";
import { summarizeTasks } from "../taskSummary";
import { BoardChatView } from "./BoardChatView";
import { weekDaysFrom } from "./boardDates";
import { BoardDialogs } from "./BoardDialogs";
import { BoardDragArea } from "./BoardDragArea";
import { BoardSidePanel } from "./BoardSidePanel";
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
  const showCalendarNotice =
    board.viewMode !== "chat" &&
    Boolean(board.calendarStatus) &&
    !board.calendarConnected;
  const summary = (
    <TasksSummaryList
      summary={summarizeTasks({
        tasks: board.tasks,
        backlogTasks: groups.backlogTasks,
        today,
      })}
    />
  );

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
            <BoardDragArea {...viewProps} />
          )}
        </div>

        <BoardDialogs board={board} mutations={mutations} actions={actions} />
      </div>
      <BoardSidePanel {...viewProps} summary={summary} />
    </div>
  );
}
