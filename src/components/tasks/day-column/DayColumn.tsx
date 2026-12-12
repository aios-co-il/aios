import { useDroppable } from "@dnd-kit/core";
import { isSameDay, isToday } from "date-fns";
import { cn } from "@/lib/utils";
import { DayColumnHeader } from "../DayColumnHeader";
import { TIME_SLOTS, type DayColumnProps } from "./dayColumnTypes";
import { forwardSidewaysWheel, useScrollToNow } from "./dayScroll";
import { TimeSlotDroppable } from "./TimeSlotDroppable";

/** One day of the weekly board: half-hour slots with that day's timed tasks and calendar events. */
export function DayColumn({
  date,
  tasks,
  onToggleComplete,
  onTaskClick,
  onDurationChange,
  onCalendarEventClick,
  onSlotDoubleClick,
  calendarEvents = [],
}: DayColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: date.toISOString(),
  });

  // Only show tasks with time
  const dayTasks = tasks.filter(
    (task) =>
      task.due_date &&
      task.due_time &&
      isSameDay(new Date(task.due_date), date),
  );
  const dayEvents = calendarEvents.filter((event) =>
    isSameDay(new Date(event.start), date),
  );

  const today = isToday(date);
  const scrollContainerRef = useScrollToNow(today);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-elevation-1 min-w-[33vw] flex-1",
        today && "border-brand-accent/60",
        isOver && "ring-2 ring-brand-accent/60",
      )}
    >
      <DayColumnHeader date={date} today={today} taskCount={dayTasks.length} />

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overscroll-y-contain"
        onWheel={forwardSidewaysWheel}
      >
        {TIME_SLOTS.map((time) => (
          <TimeSlotDroppable
            key={time}
            date={date}
            time={time}
            tasks={dayTasks}
            onToggleComplete={onToggleComplete}
            onTaskClick={onTaskClick}
            onDurationChange={onDurationChange}
            onCalendarEventClick={onCalendarEventClick}
            onSlotDoubleClick={onSlotDoubleClick}
            calendarEvents={dayEvents}
          />
        ))}
      </div>
    </div>
  );
}
