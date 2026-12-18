import { ChatTaskRow } from "../ChatTaskRow";
import type { ChatTask } from "./chatViewTypes";

/** The scrolling list of chat rows, or its empty / loading line. */
export function ChatTaskList({
  tasks,
  selectedTaskId,
  today,
  isLoading,
  onSelectTask,
  onToggleComplete,
}: {
  tasks: Array<ChatTask>;
  selectedTaskId: string | null;
  today: Date;
  isLoading?: boolean;
  onSelectTask: (task: ChatTask) => void;
  onToggleComplete: (taskId: string, completed: boolean) => void;
}) {
  return (
    <div
      className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 [scrollbar-width:thin]"
      dir="rtl"
    >
      <div className="divide-y" dir="rtl">
        {tasks.map((task) => (
          <ChatTaskRow
            key={task.id}
            task={task}
            isSelected={task.id === selectedTaskId}
            today={today}
            onSelect={() => onSelectTask(task)}
            onToggleComplete={onToggleComplete}
          />
        ))}
        {tasks.length === 0 && (
          <div className="p-8 text-center text-muted-foreground text-sm">
            {isLoading ? "טוען משימות..." : "לא נמצאו משימות"}
          </div>
        )}
      </div>
    </div>
  );
}
