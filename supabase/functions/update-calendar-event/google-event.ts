const EVENTS_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

/** The fields the request changes; unset summary and description keep the event's. */
export type EventChange = {
  eventId: string;
  summary?: string;
  description?: string;
  start: string;
  end?: string;
};

/** The event as Google has it now. Throws with Google's message when it cannot be read. */
async function existingCalendarEvent(
  accessToken: string,
  eventId: string,
): Promise<{ summary?: string; description?: string }> {
  const getEventResponse = await fetch(`${EVENTS_URL}/${eventId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const existingEvent = await getEventResponse.json();

  if (!getEventResponse.ok) {
    console.error("Failed to get existing event:", existingEvent);
    throw new Error(
      existingEvent.error?.message || "Failed to get existing event",
    );
  }
  return existingEvent;
}

/** Rewrites the event's time (and title/description when given), keeping the rest. */
export async function updateCalendarEvent(
  accessToken: string,
  change: EventChange,
): Promise<{ id: string; htmlLink: string }> {
  // First, get the existing event to preserve fields not being updated
  const existingEvent = await existingCalendarEvent(
    accessToken,
    change.eventId,
  );

  // Update event in Google Calendar - merge with existing data
  const event = {
    summary: change.summary ?? existingEvent.summary,
    description: change.description ?? existingEvent.description ?? "",
    start: {
      dateTime: change.start,
      timeZone: "Asia/Jerusalem",
    },
    end: {
      dateTime:
        change.end ||
        new Date(
          new Date(change.start).getTime() + 60 * 60 * 1000,
        ).toISOString(),
      timeZone: "Asia/Jerusalem",
    },
  };

  const calendarResponse = await fetch(`${EVENTS_URL}/${change.eventId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });

  const eventData = await calendarResponse.json();

  if (!calendarResponse.ok) {
    console.error("Google Calendar API error:", eventData);
    throw new Error(eventData.error?.message || "Failed to update event");
  }
  return eventData;
}
