/** Google Calendar event reads and patches, and the result Carmen's tools return. */

import {
  extractConferenceUrl,
  conferenceKindFromUrl,
} from "./conference-url.mjs";

export function googleEventPatchUrl(eventId, { conference = false } = {}) {
  const params = new URLSearchParams({ sendUpdates: "all" });
  if (conference) {
    params.set("conferenceDataVersion", "1");
  }
  return `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(String(eventId))}?${params}`;
}

export function summarizeEventResult(event, extras = {}) {
  const conference_url = extractConferenceUrl(event);
  const attendees = (event?.attendees || [])
    .map((a) => a.email)
    .filter(Boolean);
  return {
    success: true,
    event_id: event?.id || null,
    event_link: event?.htmlLink || null,
    title: event?.summary || null,
    start: event?.start?.dateTime || event?.start?.date || null,
    attendees,
    conference_url,
    conference_type: conferenceKindFromUrl(conference_url),
    ...extras,
  };
}

export async function googleCalendarGetEvent(
  accessToken,
  eventId,
  fetchImpl = fetch,
) {
  const resp = await fetchImpl(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(String(eventId))}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      error: `שגיאת Google Calendar (קריאת אירוע): ${data?.error?.message || resp.status}`,
    };
  }
  return { event: data };
}

export async function googleCalendarPatchEvent(
  accessToken,
  eventId,
  patch,
  { conference = false } = {},
  fetchImpl = fetch,
) {
  const resp = await fetchImpl(googleEventPatchUrl(eventId, { conference }), {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(patch),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      error: `שגיאת Google Calendar: ${data?.error?.message || resp.status}`,
    };
  }
  return { event: data };
}
