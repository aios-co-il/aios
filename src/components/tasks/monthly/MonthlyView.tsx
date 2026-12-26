/** The task board's month view: weekday headers over a grid of droppable days. */
import type { Task } from "../taskTypes";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MonthDayCell } from "./MonthDayCell";
import { WEEKDAYS, monthGridDays } from "./monthGrid";

interface MonthlyViewProps {
  currentDate: Date;
  tasks: Array<Task>;
  onDayClick: (date: Date) => void;
  onTaskClick: (task: Task) => void;
}

export function MonthlyView({
  currentDate,
  tasks,
  onDayClick,
  onTaskClick,
}: MonthlyViewProps) {
  const calendarDays = monthGridDays(currentDate);

  return (
    <div className="flex flex-1 md:min-w-[640px] flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-elevation-1">
      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b bg-muted/40">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="px-0.5 md:px-2 py-2.5 text-center text-xs font-semibold text-muted-foreground"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid. ScrollArea defaults to LTR, which mirrors the days under their headers. */}
      <ScrollArea dir="rtl" className="flex-1">
        <div className="grid grid-cols-7">
          {calendarDays.map((date, index) =>
            date ? (
              <MonthDayCell
                key={date.toISOString()}
                date={date}
                tasks={tasks}
                currentMonth={currentDate}
                onDayClick={onDayClick}
                onTaskClick={onTaskClick}
              />
            ) : (
              <div
                key={`empty-${index}`}
                className="min-h-[132px] p-1 md:p-2 border-b border-s border-border/60 bg-muted/30"
              />
            ),
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
