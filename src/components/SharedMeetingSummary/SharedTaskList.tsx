import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { SharedMeetingTask } from "../../../supabase/functions/_shared/meeting-summary/share-types.ts";

interface SharedTaskListProps {
  tasks: Array<SharedMeetingTask>;
  pending: boolean;
  onToggle: (taskId: string, done: boolean) => void;
}

function dueLabel(task: SharedMeetingTask): string {
  if (task.due_date) {
    return new Date(`${task.due_date}T12:00:00`).toLocaleDateString("he-IL");
  }
  return task.due_text ?? "";
}

/** Open tasks first; each row toggles done. */
export function SharedTaskList({
  tasks,
  pending,
  onToggle,
}: SharedTaskListProps) {
  if (tasks.length === 0) {
    return <p className="text-sm text-muted-foreground">אין משימות עדיין.</p>;
  }
  const ordered = [...tasks].sort((a, b) => Number(a.done) - Number(b.done));

  return (
    <ul className="space-y-2">
      {ordered.map((task) => (
        <li
          key={task.id}
          className="flex items-start gap-3 rounded-lg border p-3"
        >
          <Checkbox
            checked={task.done}
            disabled={pending}
            onCheckedChange={(checked) => onToggle(task.id, checked === true)}
            aria-label={task.done ? "סמן כפתוחה" : "סמן כבוצעה"}
            className="mt-1"
          />
          <div className="flex-1 text-right">
            <p
              className={cn(
                "text-sm",
                task.done && "text-muted-foreground line-through",
              )}
            >
              {task.title}
            </p>
            <p className="text-xs text-muted-foreground">
              {[task.owner, dueLabel(task)].filter(Boolean).join(" · ")}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
