/** Update an existing Google event: merge attendees and add Meet or Zoom without dropping guests. */

import { mergeAttendees } from "./attendees.mjs";
import {
  applyZoomLinkToEvent,
  buildMeetConferenceData,
  conferenceKindFromUrl,
  extractConferenceUrl,
} from "./conference-url.mjs";
import {
  googleCalendarGetEvent,
  googleCalendarPatchEvent,
  summarizeEventResult,
} from "./google-event.mjs";
import { buildUpdateMessage } from "./update-message.mjs";
import { zoomUnavailableMessage } from "./zoom.mjs";

/**
 * GET existing event, merge attendees, add Meet/Zoom conference without dropping guests.
 */
export async function updateExistingCalendarEvent({
  accessToken,
  eventId,
  fieldPatch = {},
  conferenceType = "none",
  extraEmails = [],
  extraNamed = [],
  createZoomMeetingFn = /** @type {null | ((existing: import("../calendar-recording-match.ts").CalendarEventLike) => Promise<{join_url?: string, configured?: boolean, error?: string}>)} */ (
    null
  ),
  fetchImpl = fetch,
}) {
  const got = await googleCalendarGetEvent(accessToken, eventId, fetchImpl);
  if (got.error) {
    return got;
  }
  const existing = got.event;

  const patch = { ...fieldPatch };
  const existingAttendees = existing.attendees || [];
  const mergedAttendees = mergeAttendees(
    existingAttendees,
    extraEmails,
    extraNamed,
  );
  const attendeesChanged =
    mergedAttendees.length !== existingAttendees.length ||
    extraEmails.length > 0 ||
    extraNamed.length > 0;
  if (attendeesChanged) {
    patch.attendees = mergedAttendees;
  }

  let zoom_available = null;
  let zoom_status = null;
  let appliedConference = "none";
  let needsConferenceVersion = false;
  const existingUrl = extractConferenceUrl(existing);

  if (conferenceType === "zoom") {
    if (typeof createZoomMeetingFn !== "function") {
      zoom_available = false;
      zoom_status = zoomUnavailableMessage();
      if (!existingUrl) {
        patch.conferenceData = buildMeetConferenceData();
        needsConferenceVersion = true;
        appliedConference = "meet";
      }
    } else {
      const zoom = await createZoomMeetingFn(existing);
      if (zoom?.join_url) {
        zoom_available = true;
        Object.assign(
          patch,
          applyZoomLinkToEvent({ ...existing, ...patch }, zoom.join_url),
        );
        appliedConference = "zoom";
      } else {
        zoom_available = zoom?.configured !== false;
        zoom_status = zoom?.error || zoomUnavailableMessage();
        if (!existingUrl) {
          patch.conferenceData = buildMeetConferenceData();
          needsConferenceVersion = true;
          appliedConference = "meet";
        }
      }
    }
  } else if (conferenceType === "meet") {
    if (conferenceKindFromUrl(existingUrl) === "meet") {
      appliedConference = "meet";
    } else {
      patch.conferenceData = buildMeetConferenceData();
      needsConferenceVersion = true;
      appliedConference = "meet";
    }
  }

  if (Object.keys(patch).length === 0) {
    return {
      error: "לא סופק שום שדה לעדכון (title/date/notes/conference/attendees)",
    };
  }

  const patched = await googleCalendarPatchEvent(
    accessToken,
    eventId,
    patch,
    { conference: needsConferenceVersion },
    fetchImpl,
  );
  if (patched.error) {
    return patched;
  }

  return summarizeEventResult(patched.event, {
    zoom_available,
    zoom_status,
    conference_requested: conferenceType,
    conference_applied: appliedConference,
    attendees_added: extraEmails,
    message: buildUpdateMessage({
      conferenceType,
      appliedConference,
      zoom_status,
      attendeesChanged,
    }),
  });
}
