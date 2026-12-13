// Every calendar on the owner's list and their events in the window, merged
// and sorted by start time.

/** A calendarList entry, as Google sends it. */
type GoogleCalendar = {
  id: string;
  summary?: string;
  backgroundColor?: string;
  foregroundColor?: string;
  primary?: boolean;
};

/** A Google event with the calendar it came from. */
type CalendarEvent = Record<string, unknown> & {
  start?: { dateTime?: string; date?: string };
};

/** The success body: all events and the calendars they came from. */
export async function loadCalendarEvents(
  accessToken: string,
  timeMin: string,
  timeMax: string,
) {
  const calendars = await calendarList(accessToken);
  const allEvents: Array<CalendarEvent> = [];
  for (const calendar of calendars) {
    allEvents.push(
      ...(await calendarEvents(accessToken, calendar, timeMin, timeMax)),
    );
  }
  allEvents.sort((a, b) => {
    const aStart = new Date((a.start?.dateTime || a.start?.date) as string);
    const bStart = new Date((b.start?.dateTime || b.start?.date) as string);
    return aStart.getTime() - bStart.getTime();
  });
  return {
    success: true,
    events: allEvents,
    calendars: calendars.map((cal) => ({
      id: cal.id,
      name: cal.summary,
      color: cal.backgroundColor || cal.foregroundColor,
      primary: cal.primary || false,
    })),
  };
}

/** The owner's calendar list; throws with Google's message when it fails. */
async function calendarList(
  accessToken: string,
): Promise<Array<GoogleCalendar>> {
  const calendarListResponse = await fetch(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    },
  );
  if (!calendarListResponse.ok) {
    const errorData = await calendarListResponse.json();
    console.error("Calendar list API error:", errorData);
    throw new Error(
      errorData.error?.message || "Failed to fetch calendar list",
    );
  }
  const calendarListData = await calendarListResponse.json();
  return calendarListData.items || [];
}

/** One calendar's events, tagged with the calendar; a failed calendar is skipped. */
async function calendarEvents(
  accessToken: string,
  calendar: GoogleCalendar,
  timeMin: string,
  timeMax: string,
): Promise<Array<CalendarEvent>> {
  try {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events`,
    );
    url.searchParams.append("timeMin", timeMin);
    url.searchParams.append("timeMax", timeMax);
    url.searchParams.append("singleEvents", "true");
    url.searchParams.append("orderBy", "startTime");

    const calendarResponse = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });
    if (!calendarResponse.ok) {
      console.warn(`Failed to fetch events from calendar ${calendar.summary}`);
      return [];
    }
    const eventsData = await calendarResponse.json();
    return (eventsData.items || []).map((event: CalendarEvent) => ({
      ...event,
      calendarId: calendar.id,
      calendarName: calendar.summary,
      calendarColor: calendar.backgroundColor || calendar.foregroundColor,
    }));
  } catch (calError) {
    console.error(
      `Error fetching events from calendar ${calendar.summary}:`,
      calError,
    );
    return [];
  }
}
