/**
 * Google Calendar conference + attendee helpers for Carmen tools.
 * Moved to calendar-conference/; this path stays for its importers.
 */

export {
  collectExtraAttendeeEmails,
  mergeAttendees,
  mergeNamedPrimaryAttendee,
  normalizeEmail,
} from "./calendar-conference/attendees.mjs";
export {
  applyZoomLinkToEvent,
  buildMeetConferenceData,
  conferenceKindFromUrl,
  eventDurationMinutes,
  extractConferenceUrl,
  resolveRequestedConference,
} from "./calendar-conference/conference-url.mjs";
export {
  googleCalendarGetEvent,
  googleCalendarPatchEvent,
  googleEventPatchUrl,
  summarizeEventResult,
} from "./calendar-conference/google-event.mjs";
export { resolveCarmenAttendeeEmail } from "./calendar-conference/carmen-attendee.mjs";
export {
  createZoomMeeting,
  fetchZoomAccessToken,
  zoomUnavailableMessage,
} from "./calendar-conference/zoom.mjs";
export { updateExistingCalendarEvent } from "./calendar-conference/update-event.mjs";
