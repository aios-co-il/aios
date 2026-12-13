/** create_event, update_event and delete_event on the connection's calendar. */
import type { UnifiedCalendar } from "./connection.ts";
import { respond } from "./respond.ts";

type Body = Record<string, unknown>;

/** Creates an event (an hour long when no end is given). */
export async function createEvent(
  api: UnifiedCalendar,
  body: Body,
): Promise<Response> {
  const { summary, description, start, end, attendees } = body;

  if (!summary || !start) {
    throw new Error("Missing required fields: summary and start");
  }

  const eventBody: Record<string, unknown> = {
    title: summary,
    description: description || "",
    start_at: start,
    end_at:
      end ||
      new Date(
        new Date(start as string).getTime() + 60 * 60 * 1000,
      ).toISOString(),
    timezone: "Asia/Jerusalem",
  };

  if (attendees && Array.isArray(attendees) && attendees.length > 0) {
    eventBody.attendees = attendees.map((email: string) => ({ email }));
  }

  const response = await fetch(`${api.baseUrl}/event`, {
    method: "POST",
    headers: api.headers,
    body: JSON.stringify(eventBody),
  });

  const eventData = await response.json();

  if (!response.ok) {
    console.error("Unified.to create event error:", eventData);
    throw new Error(eventData?.message || "Failed to create event");
  }

  return respond({
    success: true,
    eventId: eventData.id,
    htmlLink: eventData.web_url || null,
  });
}

/** Updates the fields given; the time zone is always reset to Jerusalem. */
export async function updateEvent(
  api: UnifiedCalendar,
  body: Body,
): Promise<Response> {
  const { eventId, summary, description, start, end } = body;

  if (!eventId) {
    throw new Error("Missing required field: eventId");
  }

  const updateBody: Record<string, unknown> = {};
  if (summary !== undefined) {
    updateBody.title = summary;
  }
  if (description !== undefined) {
    updateBody.description = description;
  }
  if (start) {
    updateBody.start_at = start;
  }
  if (end) {
    updateBody.end_at = end;
  }
  updateBody.timezone = "Asia/Jerusalem";

  const response = await fetch(`${api.baseUrl}/event/${eventId}`, {
    method: "PUT",
    headers: api.headers,
    body: JSON.stringify(updateBody),
  });

  const eventData = await response.json();

  if (!response.ok) {
    console.error("Unified.to update event error:", eventData);
    throw new Error(eventData?.message || "Failed to update event");
  }

  return respond({
    success: true,
    eventId: eventData.id,
  });
}

/** Deletes the event. */
export async function deleteEvent(
  api: UnifiedCalendar,
  body: Body,
): Promise<Response> {
  const { eventId } = body;

  if (!eventId) {
    throw new Error("Missing required field: eventId");
  }

  const response = await fetch(`${api.baseUrl}/event/${eventId}`, {
    method: "DELETE",
    headers: api.headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error("Unified.to delete event error:", errorData);
    throw new Error(errorData?.message || "Failed to delete event");
  }

  return respond({ success: true });
}
