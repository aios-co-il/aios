/** Who the task is for, its client or lead, who gave it, and its due date. */
import { Building2, Calendar, Megaphone, UserRound } from "lucide-react";
import { format } from "date-fns";
import { he } from "date-fns/locale";
import type { TaskAssignmentLabels } from "@/lib/taskAssignment";

export function TaskAssignmentLines(props: {
  labels: TaskAssignmentLabels;
  dueDate?: string | null;
}) {
  const { labels, dueDate } = props;
  const related = labels.client || labels.lead;
  return (
    <>
      {labels.assignedTo && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Megaphone className="h-3 w-3 shrink-0" />
          שויכה ל: {labels.assignedTo}
        </div>
      )}
      {related && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Building2 className="h-3 w-3 shrink-0" />
          {labels.client ? `לקוח: ${labels.client}` : `ליד: ${labels.lead}`}
        </div>
      )}
      {labels.givenBy && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <UserRound className="h-3 w-3 shrink-0" />
          ניתנה על ידי {labels.givenBy}
        </div>
      )}

      {dueDate && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Calendar className="h-3 w-3" />
          {format(new Date(dueDate), "d בMMMM yyyy", { locale: he })}
        </div>
      )}
    </>
  );
}
