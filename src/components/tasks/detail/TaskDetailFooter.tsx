import { ListTodo, Save, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { TaskDetailTask } from "./taskDetailModel";
import type { TaskDetailState } from "./useTaskDetail";

export interface TaskDetailActions {
  onOpenChange: (open: boolean) => void;
  onDelete?: (taskId: string) => void;
  onMoveToBacklog?: (taskId: string) => void;
}

/** Delete, move to the list (when scheduled) and save. */
export function TaskDetailFooter({
  detail,
  task,
  onOpenChange,
  onDelete,
  onMoveToBacklog,
}: TaskDetailActions & { detail: TaskDetailState; task: TaskDetailTask }) {
  const { isMobile, isPanel, saveTask } = detail;
  return (
    <div
      className={cn(
        "flex justify-between border-t bg-card shrink-0 gap-2 flex-wrap",
        isMobile ? "px-3 py-2.5" : "px-4 py-3",
      )}
    >
      <div className="flex gap-2">
        {onDelete && (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => {
              onDelete(task.id);
              onOpenChange(false);
            }}
          >
            <Trash2 className="h-4 w-4" />
            מחק
          </Button>
        )}
        {(task.due_date || task.due_time) && onMoveToBacklog && (
          <Button
            variant="outline"
            size="sm"
            className="bg-card"
            onClick={() => {
              onMoveToBacklog(task.id);
              if (!isPanel) {
                onOpenChange(false);
              }
            }}
          >
            <ListTodo className="h-4 w-4" />
            העבר לרשימה
          </Button>
        )}
      </div>
      <Button onClick={() => saveTask.mutate()} disabled={saveTask.isPending}>
        <Save className="h-4 w-4" />
        שמור שינויים
      </Button>
    </div>
  );
}
