/** A task card for a client, lead or campaigner page: status, assignment, due date and a finish button. */
import { Pencil } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  describeTaskAssignment,
  type TaskAssignmentSource,
} from "@/lib/taskAssignment";
import { cn } from "@/lib/utils";
import { CompleteTaskButton } from "./CompleteTaskButton";
import { TaskAssignmentLines } from "./TaskAssignmentLines";
import { TaskStatusBadge } from "./TaskStatusBadge";
import { priorityTone } from "./taskPriority";

type EntityTask = TaskAssignmentSource & {
  id: string;
  title: string;
  priority: number;
  due_date?: string | null;
  notes?: string | null;
};

export function EntityTaskCard({
  task,
  isCompleted,
  clientName,
  compact,
  tintByPriority,
  onEdit,
  onToggleComplete,
}: {
  task: EntityTask;
  isCompleted: boolean;
  clientName?: string;
  compact?: boolean;
  tintByPriority?: boolean;
  onEdit: () => void;
  onToggleComplete: (completed: boolean) => void;
}) {
  const labels = describeTaskAssignment(task, clientName);

  return (
    <Card
      className={cn(
        "cursor-pointer hover:shadow-elevation-2 transition-shadow",
        tintByPriority && priorityTone(task.priority),
      )}
      onClick={onEdit}
    >
      <CardContent className={cn("space-y-2", compact ? "p-3" : "p-4")}>
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-semibold text-sm flex-1">{task.title}</h4>
          <div className="flex items-center gap-1 shrink-0">
            <TaskStatusBadge
              isCompleted={isCompleted}
              priority={task.priority}
              compact={compact}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              aria-label="ערוך משימה"
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <TaskAssignmentLines labels={labels} dueDate={task.due_date} />

        {!compact && task.notes && (
          <p className="text-xs text-muted-foreground line-clamp-2">
            {task.notes}
          </p>
        )}

        <CompleteTaskButton
          isCompleted={isCompleted}
          compact={compact}
          onToggleComplete={onToggleComplete}
        />
      </CardContent>
    </Card>
  );
}
