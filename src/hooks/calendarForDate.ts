import { getCalendarEvents } from "@/lib/calendarApi";
import { parseCalendarEventsPayload } from "@/lib/calendarEventsPayload";

/** Read one local calendar day, retaining the provider's absent-events behavior. */
export async function calendarForDate(selectedDate: Date, tenantId: string) {
  const startOfDay = new Date(selectedDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(selectedDate);
  endOfDay.setHours(23, 59, 59, 999);
  const data: unknown = await getCalendarEvents(
    startOfDay.toISOString(),
    endOfDay.toISOString(),
    { tenantId },
  );
  return typeof data === "object" && data && "events" in data && data.events
    ? parseCalendarEventsPayload(data).events
    : undefined;
}
