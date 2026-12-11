import { cn } from "@/lib/utils";

import { TaskBacklogPanel } from "../OverdueTasksPanel";
import { BoardPeriodView } from "./BoardPeriodView";
import type { BoardViewProps } from "./boardViewProps";

/** Desktop: the backlog panel beside the calendar view. */
export function BoardDesktopView(props: BoardViewProps) {
  const { board, mutations, actions, groups } = props;
  return (
    <div className="hidden md:flex md:flex-col flex-1 relative min-h-0 overflow-x-auto overflow-y-auto overscroll-contain">
      {/* Day and month fill the width beside the backlog; the week
        keeps its column widths and scrolls sideways. */}
      <div
        className={cn(
          "flex gap-3 pb-4 min-h-0",
          board.viewMode === "weekly" ? "w-fit" : "w-full min-w-fit",
        )}
      >
        {/* Task Backlog Panel - Sticky on desktop, first in DOM for RTL (appears on right) */}
        <div className="sticky right-0 top-0 z-20 shrink-0 self-start bg-background">
          <TaskBacklogPanel
            tasks={groups.backlogTasks}
            onToggleComplete={actions.toggleComplete}
            onTaskClick={actions.openTask}
            onAddTask={actions.addFromBacklog}
            isLoading={
              board.isLoading ||
              mutations.addTask.isPending ||
              !board.canQuickAddTask
            }
            clientsList={board.clientsList}
            campaignersList={board.campaignersList}
            onUpdateClient={(taskId, clientId) =>
              mutations.updateTaskClient.mutate({ taskId, clientId })
            }
            onUpdateCampaigner={(taskId, campaignerId) =>
              mutations.updateTaskCampaigner.mutate({ taskId, campaignerId })
            }
            defaultCampaignerId={board.primaryCampaignerId}
          />
        </div>

        <BoardPeriodView {...props} days={groups.weekDays} />
      </div>
    </div>
  );
}
