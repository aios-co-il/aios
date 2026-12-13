import { differenceInMinutes, parseISO } from "date-fns";
import type { EventForm } from "./useEventForm";
import type {
  CalendarEvent,
  CalendarEventEditDialogProps,
} from "./eventEditTypes";

/** Saves the form's title, description and local start/end back to the event. */
export function saveEvent(
  event: CalendarEvent,
  form: EventForm,
  onSave: CalendarEventEditDialogProps["onSave"],
): void {
  onSave(event.id, {
    summary: form.title,
    description: form.description,
    start: `${form.startDate}T${form.startTime}:00`,
    end: `${form.endDate}T${form.endTime}:00`,
  });
}

/** Turns the event into a task at the form's start, as long as the event (30 minutes when unknown), and closes the dialog. */
export function createTaskFromEvent(
  event: CalendarEvent,
  form: EventForm,
  onCreateTask: NonNullable<CalendarEventEditDialogProps["onCreateTask"]>,
  onOpenChange: (open: boolean) => void,
): void {
  const base = {
    title: form.title,
    notes: form.description,
    dueDate: form.startDate,
    dueTime: form.startTime,
  };
  try {
    const durationMinutes = differenceInMinutes(
      parseISO(event.end),
      parseISO(event.start),
    );
    onCreateTask({
      ...base,
      durationMinutes: durationMinutes > 0 ? durationMinutes : 30,
    });
    onOpenChange(false);
  } catch {
    // Use current form values if parsing fails
    onCreateTask({ ...base, durationMinutes: 30 });
    onOpenChange(false);
  }
}
