import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { cn } from "@/lib/utils";
import { ResizableTaskItem } from "../ResizableTaskItem";
import type { Task } from "../taskTypes";
import { DraggableCalendarEventBlock } from "./CalendarEventBlock";
import {
  SLOT_HEIGHT,
  halfHourSlot,
  type CalendarEvent,
} from "./dayColumnTypes";

/** One half-hour row of the day: a drop target with the events and timed tasks that start in it. */
export function TimeSlotDroppable({
  date,
  time,
  tasks,
  onToggleComplete,
  onTaskClick,
  onDurationChange,
  onCalendarEventClick,
  onSlotDoubleClick,
  calendarEvents = [],
}: {
  date: Date;
  time: string;
  tasks: Array<Task>;
  onToggleComplete: (taskId: string, completed: boolean) => void;
  onTaskClick: (task: Task) => void;
  onDurationChange?: (taskId: string, newDuration: number) => void;
  onCalendarEventClick?: (event: CalendarEvent) => void;
  onSlotDoubleClick?: (date: Date, time: string) => void;
  calendarEvents?: Array<CalendarEvent>;
}) {
  const droppableId = `${date.toISOString()}_${time}`;
  const { setNodeRef, isOver } = useDroppable({ id: droppableId });

  const slotTasks = tasks.filter((t) => {
    if (!t.due_time) {
      return false;
    }
    return t.due_time.startsWith(time);
  });

  const slotEvents = calendarEvents.filter(
    (event) => halfHourSlot(new Date(event.start)) === time,
  );

  const taskIds = slotTasks.map((t) => t.id);

  return (
    <div
      ref={setNodeRef}
      onDoubleClick={() => onSlotDoubleClick?.(date, time)}
      className={cn(
        "flex items-start gap-1 py-0.5 px-1 border-b border-border/60 cursor-pointer transition-colors hover:bg-muted/40",
        time.endsWith(":30") && "border-dashed",
        isOver && "bg-brand-accent-50 dark:bg-brand-accent-950/40",
      )}
      style={{ minHeight: `${SLOT_HEIGHT}px`, position: "relative" }}
    >
      <span className="text-[10px] text-muted-foreground/80 tabular-nums w-8 shrink-0 pt-1">
        {time}
      </span>
      <div
        className="flex-1 min-w-0 relative"
        style={{ minHeight: `${SLOT_HEIGHT - 8}px` }}
      >
        {slotEvents.map((event) => (
          <DraggableCalendarEventBlock
            key={event.id}
            event={event}
            slotHeight={SLOT_HEIGHT}
            onClick={() => onCalendarEventClick?.(event)}
          />
        ))}

        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {slotTasks.map((task, index) => (
            <ResizableTaskItem
              key={task.id}
              task={task}
              onToggleComplete={onToggleComplete}
              onClick={() => onTaskClick(task)}
              onDurationChange={onDurationChange}
              compact
              slotHeight={SLOT_HEIGHT}
              taskIndex={index}
              totalTasksInSlot={slotTasks.length}
            />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}
