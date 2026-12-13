import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import type { CalendarEvent } from "./dayColumnTypes";

function hhmm(d: Date): string {
  const hours = d.getHours().toString().padStart(2, "0");
  const mins = d.getMinutes().toString().padStart(2, "0");
  return `${hours}:${mins}`;
}

/** A calendar event in its start slot, as tall as its half-hours; it can be dragged to another slot. */
export function DraggableCalendarEventBlock({
  event,
  slotHeight,
  onClick,
}: {
  event: CalendarEvent;
  slotHeight: number;
  onClick?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `calendar-event-${event.id}`,
      data: { type: "calendar-event", event },
    });

  const startTime = new Date(event.start);
  const endTime = new Date(event.end);
  const durationMinutes =
    (endTime.getTime() - startTime.getTime()) / (1000 * 60);
  const slots = Math.max(1, Math.ceil(durationMinutes / 30));
  const height = slots * slotHeight - 4;

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        height: `${height}px`,
        zIndex: isDragging ? 50 : 5,
      }
    : {
        height: `${height}px`,
        zIndex: 5,
      };

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className={cn(
        "absolute left-8 right-1 overflow-hidden rounded-md border border-s-[3px] border-border border-s-brand-neutral bg-muted px-2 py-0.5 text-xs cursor-pointer transition-colors hover:bg-muted/70 touch-none",
        isDragging && "opacity-50 shadow-elevation-2",
      )}
      style={style}
    >
      <div className="flex items-center gap-1 truncate">
        <span className="text-muted-foreground text-[10px] tabular-nums">
          {hhmm(startTime)}-{hhmm(endTime)}
        </span>
        <span className="font-medium truncate">{event.title}</span>
      </div>
    </div>
  );
}
