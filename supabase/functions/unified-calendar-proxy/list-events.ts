/** list_events: the connection's events in the app's Google-like shape. */
import type { UnifiedCalendar } from "./connection.ts";
import { respond } from "./respond.ts";

type UnifiedEvent = Record<string, string | undefined>;

/** Fetches the events (updated since timeMin) and transforms them. */
export async function listEvents(
  api: UnifiedCalendar,
  body: Record<string, unknown>,
): Promise<Response> {
  const { timeMin } = body;
  const url = new URL(`${api.baseUrl}/event`);
  if (timeMin) {
    url.searchParams.append("updated_gte", timeMin as string);
  }
  // Unified.to uses query params for filtering

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: api.headers,
  });

  const events = await response.json();

  if (!response.ok) {
    console.error("Unified.to calendar list error:", events);
    throw new Error(events?.message || "Failed to fetch calendar events");
  }

  // Transform Unified.to event format to match our existing format
  const transformedEvents = (Array.isArray(events) ? events : []).map(
    toAppEvent,
  );

  return respond({
    success: true,
    events: transformedEvents,
    calendars: [],
  });
}

/** One Unified.to event as the calendar screens read it. */
function toAppEvent(event: UnifiedEvent) {
  return {
    id: event.id,
    summary: event.title || event.subject || "ללא כותרת",
    description: event.description || event.notes || "",
    start: {
      dateTime: event.start_at || event.start,
      timeZone: event.timezone || "Asia/Jerusalem",
    },
    end: {
      dateTime: event.end_at || event.end,
      timeZone: event.timezone || "Asia/Jerusalem",
    },
    calendarId: event.calendar_id,
    calendarName: event.calendar_id ? "Unified Calendar" : undefined,
    calendarColor: "#4285f4",
  };
}
