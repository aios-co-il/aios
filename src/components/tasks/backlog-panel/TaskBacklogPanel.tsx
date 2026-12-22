import type { Task } from "../taskTypes";
import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { QuickTaskInput, QuickTaskPayload } from "../QuickTaskInput";
import {
  BacklogCollapsedRail,
  BacklogPanelHeader,
} from "../BacklogPanelHeader";
import { groupBacklogTasks } from "../groupBacklogTasks";
import { BacklogSections, type BacklogCardHandlers } from "./BacklogSections";

interface TaskBacklogPanelProps extends BacklogCardHandlers {
  tasks: Array<Task>;
  onAddTask?: (payload: QuickTaskPayload) => void;
  isLoading?: boolean;
  defaultCampaignerId?: string | null;
  /** mobileFull = full-height scrollable list for the mobile Tasks page default view */
  variant?: "desktop" | "mobileFull";
}

/**
 * The task backlog (undated, waiting for a time, overdue) as a white report
 * section. Tasks are dragged from here onto the calendar and back.
 */
export function TaskBacklogPanel({
  tasks,
  onAddTask,
  isLoading,
  variant = "desktop",
  defaultCampaignerId,
  ...cardHandlers
}: TaskBacklogPanelProps) {
  const isMobileFull = variant === "mobileFull";
  const [isExpanded, setIsExpanded] = useState(true);
  const showExpanded = isMobileFull || isExpanded;
  const { setNodeRef, isOver } = useDroppable({ id: "backlog" });
  const { overdue, untimed, unscheduled } = groupBacklogTasks(
    tasks,
    new Date(),
  );

  // Always render the panel, even when empty - so user can add tasks
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col rounded-2xl border bg-card text-card-foreground shadow-elevation-1 transition-all duration-200",
        isMobileFull
          ? "w-full min-w-0 h-full min-h-0 shrink"
          : cn(
              "shrink-0 h-fit",
              isExpanded ? "min-w-[33vw] w-[33vw]" : "w-[60px]",
            ),
        isOver && "ring-2 ring-brand-accent/60",
      )}
    >
      {showExpanded ? (
        <BacklogPanelHeader
          overdueCount={overdue.length}
          waitingCount={untimed.length + unscheduled.length}
          onCollapse={isMobileFull ? undefined : () => setIsExpanded(false)}
        />
      ) : (
        <BacklogCollapsedRail
          totalCount={tasks.length}
          hasOverdue={overdue.length > 0}
          onExpand={() => setIsExpanded(true)}
        />
      )}

      {showExpanded && (
        <div
          className={cn(
            "space-y-2 overflow-y-auto overscroll-contain p-3",
            isMobileFull
              ? "flex-1 min-h-0"
              : "max-h-[200px] md:max-h-[calc(100vh-250px)]",
          )}
        >
          {onAddTask && (
            <div className="mb-1 border-b pb-3">
              <QuickTaskInput
                onAddTask={onAddTask}
                disabled={isLoading}
                clientsList={cardHandlers.clientsList}
                campaignersList={cardHandlers.campaignersList}
                defaultCampaignerId={defaultCampaignerId}
              />
            </div>
          )}
          <BacklogSections
            overdue={overdue}
            untimed={untimed}
            unscheduled={unscheduled}
            isEmpty={tasks.length === 0}
            {...cardHandlers}
          />
        </div>
      )}
    </div>
  );
}

// Keep old export for backwards compatibility
export const OverdueTasksPanel = TaskBacklogPanel;
