/** One task inside a month day: its time and title, struck through when done. */
import type { Task } from "../taskTypes";
import { cn } from "@/lib/utils";

export function MonthTaskChip(props: {
  task: Task;
  onTaskClick: (task: Task) => void;
}) {
  const { task } = props;
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        props.onTaskClick(task);
      }}
      className={cn(
        "truncate rounded-e-md border-s-2 px-1 md:px-1.5 py-0.5 text-xs cursor-pointer",
        task.status === "done"
          ? "border-s-muted-foreground/40 bg-muted text-muted-foreground line-through"
          : "border-s-brand-accent bg-brand-accent-50 hover:bg-brand-accent-100 dark:bg-brand-accent-950/60 dark:hover:bg-brand-accent-900/60",
      )}
    >
      {task.due_time && (
        <span className="hidden md:inline text-muted-foreground tabular-nums me-1">
          {task.due_time.substring(0, 5)}
        </span>
      )}
      {task.title}
    </div>
  );
}
