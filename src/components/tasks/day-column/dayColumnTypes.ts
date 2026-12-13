import { generateWorkdayTimeSlots } from "@/lib/taskWorkdayHours";
import type { Task } from "../taskTypes";

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  colorId?: string;
  calendarId?: string;
}

export interface DayColumnProps {
  date: Date;
  tasks: Array<Task>;
  onAddTask: (title: string, date: Date, time?: string) => void;
  onToggleComplete: (taskId: string, completed: boolean) => void;
  onTaskClick: (task: Task) => void;
  onDurationChange?: (taskId: string, newDuration: number) => void;
  onCalendarEventClick?: (event: CalendarEvent) => void;
  onSlotDoubleClick?: (date: Date, time: string) => void;
  isLoading?: boolean;
  isCurrentDay?: boolean;
  calendarEvents?: Array<CalendarEvent>;
}

export const TIME_SLOTS = generateWorkdayTimeSlots();
export const SLOT_HEIGHT = 40; // Height in pixels for each half-hour slot

/** The half-hour slot ("HH:00" or "HH:30") a time falls in. */
export function halfHourSlot(d: Date): string {
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes() >= 30 ? "30" : "00"}`;
}
