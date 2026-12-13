import type { Task } from "../taskTypes";
import { Clock, AlertTriangle, Inbox } from "lucide-react";
import { BacklogTaskCard } from "../BacklogTaskCard";
import { BacklogSection } from "../BacklogPanelHeader";

export interface BacklogCardHandlers {
  onToggleComplete: (taskId: string, completed: boolean) => void;
  onTaskClick: (task: Task) => void;
  clientsList?: Array<{ id: string; name: string }>;
  campaignersList?: Array<{ id: string; full_name: string }>;
  onUpdateClient?: (taskId: string, clientId: string | null) => void;
  onUpdateCampaigner?: (taskId: string, campaignerId: string | null) => void;
}

interface BacklogSectionsProps extends BacklogCardHandlers {
  overdue: Array<Task>;
  untimed: Array<Task>;
  unscheduled: Array<Task>;
  isEmpty: boolean;
}

/** The three backlog lists (undated, waiting for a time, overdue) and the empty text. */
export function BacklogSections({
  overdue,
  untimed,
  unscheduled,
  isEmpty,
  onToggleComplete,
  onTaskClick,
  clientsList,
  campaignersList,
  onUpdateClient,
  onUpdateCampaigner,
}: BacklogSectionsProps) {
  function renderCards(list: Array<Task>, isOverdue: boolean) {
    return list.map((task) => (
      <BacklogTaskCard
        key={task.id}
        task={task}
        onToggleComplete={onToggleComplete}
        onClick={() => onTaskClick(task)}
        isOverdue={isOverdue}
        clientsList={clientsList}
        campaignersList={campaignersList}
        onUpdateClient={onUpdateClient}
        onUpdateCampaigner={onUpdateCampaigner}
      />
    ));
  }

  return (
    <>
      {/* Unscheduled first — newest quick-add tasks appear at the top */}
      {unscheduled.length > 0 && (
        <BacklogSection
          icon={<Inbox className="h-3.5 w-3.5" />}
          title="ללא תאריך"
          count={unscheduled.length}
        >
          {renderCards(unscheduled, false)}
        </BacklogSection>
      )}
      {untimed.length > 0 && (
        <BacklogSection
          icon={<Clock className="h-3.5 w-3.5" />}
          title="ממתין לזמן"
          count={untimed.length}
        >
          {renderCards(untimed, false)}
        </BacklogSection>
      )}
      {overdue.length > 0 && (
        <BacklogSection
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
          title="באיחור"
          count={overdue.length}
          danger
        >
          {renderCards(overdue, true)}
        </BacklogSection>
      )}
      {isEmpty && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          אין משימות ממתינות
        </p>
      )}
    </>
  );
}
