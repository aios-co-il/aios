/** The new event's fields from the request. */
export type NewEvent = {
  summary: string;
  description?: string;
  start: string;
  end?: string;
  attendees?: unknown;
};

/** The Google event body: Jerusalem time, one hour long unless an end is given. */
function eventBody(input: NewEvent): Record<string, unknown> {
  const event: Record<string, unknown> = {
    summary: input.summary,
    description: input.description || "",
    start: {
      dateTime: input.start,
      timeZone: "Asia/Jerusalem",
    },
    end: {
      dateTime:
        input.end ||
        new Date(
          new Date(input.start).getTime() + 60 * 60 * 1000,
        ).toISOString(),
      timeZone: "Asia/Jerusalem",
    },
  };

  // Add attendees if provided
  const attendees = input.attendees;
  if (attendees && Array.isArray(attendees) && attendees.length > 0) {
    event.attendees = attendees.map((email: string) => ({ email }));
  }
  return event;
}

/** Creates the event on the owner's primary calendar and emails the attendees. */
export async function insertCalendarEvent(
  accessToken: string,
  input: NewEvent,
): Promise<{ id: string; htmlLink: string }> {
  // Use sendUpdates=all to send email invitations to attendees
  const calendarResponse = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(eventBody(input)),
    },
  );

  const eventData = await calendarResponse.json();

  if (!calendarResponse.ok) {
    console.error("Google Calendar API error:", eventData);
    throw new Error(eventData.error?.message || "Failed to create event");
  }
  return eventData;
}
