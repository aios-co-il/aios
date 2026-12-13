import type { CalendarEventLike } from "./types.ts";

const GOOGLE_CALENDAR_BASE = "https://www.googleapis.com/calendar/v3";
const MAX_CALENDARS_PER_USER = 20;

/** The events of the user's selected calendars between timeMin and timeMax. */
export async function fetchEventsForToken(
  accessToken: string,
  timeMin: string,
  timeMax: string,
): Promise<Array<CalendarEventLike>> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const listResponse = await fetch(
    `${GOOGLE_CALENDAR_BASE}/users/me/calendarList?maxResults=${MAX_CALENDARS_PER_USER}`,
    { headers },
  );

  let calendarIds = ["primary"];
  if (listResponse.ok) {
    const listData = await listResponse.json();
    const listed = Array.isArray(listData.items)
      ? listData.items
          .filter(
            (calendar: {
              deleted?: boolean;
              selected?: boolean;
              primary?: boolean;
            }) =>
              !calendar.deleted &&
              (calendar.selected !== false || calendar.primary),
          )
          .map((calendar: { id?: string }) => calendar.id)
          .filter(Boolean)
      : [];
    if (listed.length > 0) {
      calendarIds = [...new Set(listed)] as Array<string>;
    }
  }

  const eventBatches = await Promise.all(
    calendarIds.map(async (calendarId) => {
      const url = new URL(
        `${GOOGLE_CALENDAR_BASE}/calendars/${encodeURIComponent(calendarId)}/events`,
      );
      url.searchParams.set("timeMin", timeMin);
      url.searchParams.set("timeMax", timeMax);
      url.searchParams.set("singleEvents", "true");
      url.searchParams.set("orderBy", "startTime");
      url.searchParams.set("maxResults", "250");
      const response = await fetch(url.toString(), { headers });
      if (!response.ok) {
        return [];
      }
      const data = await response.json();
      return Array.isArray(data.items) ? data.items : [];
    }),
  );
  return eventBatches.flat();
}
