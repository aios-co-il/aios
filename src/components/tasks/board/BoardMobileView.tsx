import { CalendarDays, MessageSquare } from "lucide-react";

import { Button } from "@/components/ui/button";

import { TaskBacklogPanel } from "../OverdueTasksPanel";
import { BoardFilterButton } from "./BoardFilterButton";
import { BoardMobileCalendarSheet } from "./BoardMobileCalendarSheet";
import type { BoardViewProps } from "./boardViewProps";

/** Mobile: the full task list by default; the calendar opens from its icon only. */
export function BoardMobileView(props: BoardViewProps) {
  const { board, mutations, actions, groups } = props;
  const { mobileCalendarOpen } = board;
  return (
    <div className="flex flex-col md:hidden gap-2 flex-1 min-h-0 overflow-hidden">
      <div className="flex items-center gap-2 justify-between shrink-0">
        <h1 className="text-xl font-bold">משימות</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => board.setViewMode("chat")}
            aria-label="תצוגת צ'אט"
            title="תצוגת צ'אט"
            className="shrink-0"
          >
            <MessageSquare className="h-5 w-5" />
          </Button>
          <BoardFilterButton
            activeFiltersCount={groups.activeFiltersCount}
            onClick={() => actions.openFiltersDialog(true)}
            className="relative"
            badgeClassName="absolute -top-1 -right-1 h-4 w-4 p-0 justify-center text-xs"
          />
          <Button
            variant={mobileCalendarOpen ? "default" : "outline"}
            size="icon"
            onClick={() => board.setMobileCalendarOpen((open) => !open)}
            aria-label={mobileCalendarOpen ? "סגור יומן" : "פתח יומן"}
            aria-pressed={mobileCalendarOpen}
            title="יומן"
            className="shrink-0"
          >
            <CalendarDays className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Full-height task list (default mobile view) */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <TaskBacklogPanel
          variant="mobileFull"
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

      <BoardMobileCalendarSheet {...props} />
    </div>
  );
}
