/** One day of the monthly calendar: a drop target with its tasks and open/done counts. */
import { format, isSameDay, isSameMonth, isToday } from "date-fns";
import { useDroppable } from "@dnd-kit/core";
import type { Task } from "../taskTypes";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { MonthTaskChip } from "./MonthTaskChip";

/** Shows the first three of the day's tasks and how many more there are. */
export function MonthDayCell({
  date,
  tasks,
  currentMonth,
  onDayClick,
  onTaskClick,
}: {
  date: Date;
  tasks: Array<Task>;
  currentMonth: Date;
  onDayClick: (date: Date) => void;
  onTaskClick: (task: Task) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: date.toISOString(),
  });

  const dayTasks = tasks.filter(
    (task) => task.due_date && isSameDay(new Date(task.due_date), date),
  );

  const isCurrentMonth = isSameMonth(date, currentMonth);
  const today = isToday(date);
  const completedCount = dayTasks.filter((t) => t.status === "done").length;
  const pendingCount = dayTasks.length - completedCount;

  return (
    <div
      ref={setNodeRef}
      onClick={() => onDayClick(date)}
      className={cn(
        "min-h-[132px] p-1 md:p-2 border-b border-s border-border/60 cursor-pointer transition-colors hover:bg-muted/40",
        !isCurrentMonth && "bg-muted/30 text-muted-foreground",
        isOver && "bg-brand-accent-50 dark:bg-brand-accent-950/40",
      )}
    >
      <div className="flex flex-wrap items-center justify-between mb-1">
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-medium tabular-nums",
            today && "bg-brand-accent font-bold text-brand-ink",
          )}
        >
          {format(date, "d")}
        </span>
        {dayTasks.length > 0 && (
          <div className="flex gap-1">
            {pendingCount > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-xs font-medium leading-5 tabular-nums">
                {pendingCount}
              </span>
            )}
            {completedCount > 0 && (
              <span className="rounded-full bg-status-active-surface px-1.5 text-xs font-medium leading-5 tabular-nums text-status-foreground">
                ✓{completedCount}
              </span>
            )}
          </div>
        )}
      </div>
      <ScrollArea
        dir="rtl"
        className="h-[92px] [&>[data-radix-scroll-area-viewport]>div]:!block"
      >
        <div className="space-y-1">
          {dayTasks.slice(0, 3).map((task) => (
            <MonthTaskChip
              key={task.id}
              task={task}
              onTaskClick={onTaskClick}
            />
          ))}
          {dayTasks.length > 3 && (
            <p className="text-xs text-muted-foreground text-center">
              +{dayTasks.length - 3} נוספות
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
