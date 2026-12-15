import { TaskDetailDialog } from "../detail/TaskDetailDialog";
import type { ChatTask } from "./chatViewTypes";

type DetailProps = {
  selectedTask: ChatTask | null;
  filteredTasks: Array<ChatTask>;
  onSelectTask: (task: ChatTask | null) => void;
  onDelete: (taskId: string, googleCalendarEventId?: string | null) => void;
  onMoveToBacklog?: (taskId: string) => void;
};

function closeWith(onSelectTask: DetailProps["onSelectTask"]) {
  return (open: boolean) => {
    if (!open) {
      onSelectTask(null);
    }
  };
}

/** Desktop: the selected task's panel beside the list; deleting selects the next listed task. */
export function ChatDetailPanel({
  selectedTask,
  filteredTasks,
  onSelectTask,
  onDelete,
  onMoveToBacklog,
}: DetailProps) {
  return (
    <div
      className="flex-1 flex flex-col overflow-hidden min-h-0 min-w-0 bg-muted/30"
      dir="rtl"
    >
      <TaskDetailDialog
        key={selectedTask?.id ?? "empty"}
        task={selectedTask}
        open={Boolean(selectedTask)}
        variant="panel"
        onOpenChange={closeWith(onSelectTask)}
        onDelete={(taskId) => {
          const idx = filteredTasks.findIndex((task) => task.id === taskId);
          const next = filteredTasks[idx + 1] || filteredTasks[idx - 1] || null;
          onDelete(taskId, selectedTask?.google_calendar_event_id);
          onSelectTask(next);
        }}
        onMoveToBacklog={onMoveToBacklog}
      />
    </div>
  );
}

/** Mobile: the selected task in a dialog; deleting closes it. */
export function ChatDetailDialog({
  selectedTask,
  onSelectTask,
  onDelete,
  onMoveToBacklog,
}: Omit<DetailProps, "filteredTasks">) {
  return (
    <TaskDetailDialog
      key={selectedTask?.id ?? "empty"}
      task={selectedTask}
      open={Boolean(selectedTask)}
      variant="dialog"
      onOpenChange={closeWith(onSelectTask)}
      onDelete={(taskId) => {
        onDelete(taskId, selectedTask?.google_calendar_event_id);
        onSelectTask(null);
      }}
      onMoveToBacklog={onMoveToBacklog}
    />
  );
}
