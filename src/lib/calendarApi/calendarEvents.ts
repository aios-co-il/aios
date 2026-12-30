import {
  invokeCalendarProxy,
  invokeDirectGoogle,
  type CalendarProxyOptions,
} from "./calendarTransport";

/** An event as the calendar proxy returns it. */
export interface ProviderEvent {
  id: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  description?: string;
  calendarName?: string;
  calendarColor?: string;
  colorId?: string;
  calendarId?: string;
}

type CalendarListing = {
  events?: Array<ProviderEvent>;
  calendars?: Array<{ id: string; name: string; color?: string }>;
};

/** List events between two times; direct mode returns `{ events }`. */
export async function getCalendarEvents(
  timeMin: string,
  timeMax: string,
  options: CalendarProxyOptions,
  legacyOptions?: { target_user_id?: string },
): Promise<CalendarListing | null> {
  if (options.provider === "unified") {
    return await invokeCalendarProxy(
      "list_events",
      { timeMin, timeMax },
      options,
    );
  }
  // Direct Google
  const result = await invokeDirectGoogle("get-calendar-events", {
    timeMin,
    timeMax,
    target_user_id: legacyOptions?.target_user_id,
  });
  // Normalise shape: direct returns { events: [...] }
  return result;
}

/** Create an event in the provider's calendar. */
export async function addCalendarEvent(
  eventData: {
    summary: string;
    description?: string;
    start: string;
    end?: string;
    attendees?: Array<string>;
  },
  options: CalendarProxyOptions,
  legacyOptions?: { target_user_id?: string },
) {
  if (options.provider === "unified") {
    return await invokeCalendarProxy("create_event", eventData, options);
  }
  return await invokeDirectGoogle("add-calendar-event", {
    ...eventData,
    target_user_id: legacyOptions?.target_user_id,
  });
}

/** Change an existing event. */
export async function updateCalendarEvent(
  eventData: {
    eventId: string;
    summary?: string;
    description?: string;
    start?: string;
    end?: string;
  },
  options: CalendarProxyOptions,
) {
  if (options.provider === "unified") {
    return await invokeCalendarProxy("update_event", eventData, options);
  }
  return await invokeDirectGoogle("update-calendar-event", eventData);
}

/** Delete an event by id. */
export async function deleteCalendarEvent(
  eventId: string,
  options: CalendarProxyOptions,
) {
  if (options.provider === "unified") {
    return await invokeCalendarProxy("delete_event", { eventId }, options);
  }
  return await invokeDirectGoogle("delete-calendar-event", { eventId });
}
