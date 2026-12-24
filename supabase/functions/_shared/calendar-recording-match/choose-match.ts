import {
  isMeaningfulEventTitle,
  isZoomCalendarEvent,
  linksAnotherZoomMeeting,
  matchClientFromCalendarParticipants,
  matchClientFromCalendarTitle,
  normalizeCalendarMatchText,
  participantEmailsFromEvent,
} from "./match-text.ts";
import {
  deriveTopicFromCalendarTitle,
  formatCanonicalMeetingTitle,
} from "../meeting-details/canonical-title.ts";
import type {
  CalendarClient,
  CalendarEventLike,
  CalendarRecording,
  CalendarRecordingMatch,
} from "./types.ts";

const EVENT_START_TOLERANCE_MS = 30 * 60 * 1000;
const EVENT_OVERLAP_TOLERANCE_MS = 10 * 60 * 1000;
// People often open a new Zoom instead of the event's link, so an event with
// another link still matches when both started together.
const OTHER_LINK_START_TOLERANCE_MS = 10 * 60 * 1000;

function eventDateTime(value?: {
  dateTime?: string;
  date?: string;
}): string | null {
  return value?.dateTime || null; // all-day events cannot match a recording
}

export function chooseCalendarRecordingMatch(
  recording: Pick<
    CalendarRecording,
    | "start_time"
    | "duration"
    | "meeting_topic"
    | "source"
    | "meeting_url"
    | "host_email"
    | "summary_scope"
  >,
  events: Array<CalendarEventLike>,
  clients: Array<CalendarClient>,
): CalendarRecordingMatch | null {
  if (!recording.start_time) {
    return null;
  }
  const sourceAndTopic = normalizeCalendarMatchText(
    `${recording.source || ""} ${recording.meeting_topic || ""}`,
  );
  if (
    /(?:google meet|google_meet|microsoft teams|teams|גוגל מיט|טימס)/i.test(
      sourceAndTopic,
    )
  ) {
    return null;
  }
  const recordingStart = new Date(recording.start_time).getTime();
  if (!Number.isFinite(recordingStart)) {
    return null;
  }
  const recordingEnd =
    recordingStart + Math.max(1, recording.duration || 1) * 60 * 1000;

  const candidates = events
    .flatMap((event) => {
      if (
        event.status === "cancelled" ||
        !event.id ||
        !isZoomCalendarEvent(event)
      ) {
        return [];
      }
      const startIso = eventDateTime(event.start);
      if (!startIso) {
        return [];
      }
      const eventStart = new Date(startIso).getTime();
      if (!Number.isFinite(eventStart)) {
        return [];
      }
      const endIso = eventDateTime(event.end);
      const eventEnd = endIso
        ? new Date(endIso).getTime()
        : eventStart + 60 * 60 * 1000;
      const startDelta = Math.abs(eventStart - recordingStart);
      const overlaps =
        eventStart <= recordingEnd + EVENT_OVERLAP_TOLERANCE_MS &&
        eventEnd >= recordingStart - EVENT_OVERLAP_TOLERANCE_MS;
      if (startDelta > EVENT_START_TOLERANCE_MS && !overlaps) {
        return [];
      }
      if (
        startDelta > OTHER_LINK_START_TOLERANCE_MS &&
        linksAnotherZoomMeeting(event, recording.meeting_url)
      ) {
        return [];
      }

      const title = (event.summary || "").trim();
      if (!isMeaningfulEventTitle(title)) {
        return [];
      }
      return [{ event, title, startIso, startDelta }];
    })
    .sort((a, b) => a.startDelta - b.startDelta);

  if (candidates.length === 0) {
    return null;
  }
  const best = candidates[0];
  const titleClient = matchClientFromCalendarTitle(best.title, clients);
  // An attendee's email never turns a meeting a person filed elsewhere into a client meeting.
  const openScope = ["auto", "client"].includes(
    recording.summary_scope ?? "auto",
  );
  const matchedClient =
    titleClient ??
    (openScope
      ? matchClientFromCalendarParticipants(
          best.event,
          clients,
          recording.host_email,
        )
      : null);
  const topic = deriveTopicFromCalendarTitle(best.title, matchedClient?.name);
  const meetingTopic = formatCanonicalMeetingTitle({
    clientName: matchedClient?.name,
    topic,
    meetingStartIso: recording.start_time,
  });
  return {
    eventId: best.event.id as string,
    eventTitle: best.title,
    eventStart: best.startIso,
    clientId: matchedClient?.id || null,
    clientName: matchedClient?.name || null,
    startDeltaMinutes: Math.round(best.startDelta / 60000),
    participantEmails: participantEmailsFromEvent(best.event),
    meetingTopic,
  };
}
