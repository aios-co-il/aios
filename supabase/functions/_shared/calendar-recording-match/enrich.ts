/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
import { withBotMeetingUrls } from "./bot-meeting-url.ts";
import { chooseCalendarRecordingMatch } from "./choose-match.ts";
import { loadCalendarMatchContext } from "./context.ts";
import type {
  CalendarMatchContext,
  CalendarRecording,
  CalendarRecordingMatch,
} from "./types.ts";

/**
 * Names a recording after its calendar event and, when the title names one
 * client, assigns it; updates stay inside the recording's tenant.
 */
// deno-lint-ignore no-explicit-any
export async function enrichRecordingFromCalendar(
  admin: any,
  recording: CalendarRecording,
  opts?: {
    preferredUserId?: string | null;
    context?: CalendarMatchContext;
  },
): Promise<CalendarRecordingMatch | null> {
  if (!recording.start_time) {
    return null;
  }
  if (recording.calendar_event_id && recording.client_id) {
    return null;
  }
  const start = new Date(recording.start_time);
  if (!Number.isFinite(start.getTime())) {
    return null;
  }

  const context =
    opts?.context ||
    (await loadCalendarMatchContext(admin, {
      tenantId: recording.tenant_id,
      timeMin: new Date(start.getTime() - 90 * 60 * 1000).toISOString(),
      timeMax: new Date(
        start.getTime() + Math.max(120, recording.duration || 0) * 60 * 1000,
      ).toISOString(),
      preferredUserId: opts?.preferredUserId,
      hostEmail: recording.host_email,
    }));

  const [linked] =
    recording.meeting_url === undefined
      ? await withBotMeetingUrls(admin, recording.tenant_id, [recording])
      : [recording];
  const match = recording.calendar_event_id
    ? matchFromExistingCalendarEvent(linked, context)
    : chooseCalendarRecordingMatch(linked, context.events, context.clients);
  if (!match) {
    return null;
  }

  const mayRename = !recording.topic_set_manually;
  const updateMeeting = (patch: Record<string, unknown>) => {
    const query = admin
      .from("zoom_recordings")
      .update(patch)
      .eq("tenant_id", recording.tenant_id);
    return recording.meeting_id
      ? query.eq("meeting_id", recording.meeting_id)
      : query.eq("id", recording.id);
  };
  const { error } = await updateMeeting({
    calendar_event_id: match.eventId,
    calendar_matched_at: new Date().toISOString(),
  });
  if (error) {
    console.error("[calendar-recording-match] recording update failed", error);
    return null;
  }
  // Apart from the event, so a name typed by a person never blocks saving the event.
  if (mayRename) {
    const { error: renameError } = await updateMeeting({
      meeting_topic: match.meetingTopic,
    }).eq("topic_set_manually", false);
    if (renameError) {
      console.error("[calendar-recording-match] rename failed", renameError);
    }
  }

  if (!recording.client_id && match.clientId) {
    const { data: assigned, error: clientError } = await updateMeeting({
      client_id: match.clientId,
      suggested_client_id: null,
    })
      .is("client_id", null)
      .select("id");
    if (clientError) {
      console.error(
        "[calendar-recording-match] client assignment failed",
        clientError,
      );
    }
    if (assigned?.length === 0) {
      // Someone assigned the meeting meanwhile, so their client is the one to deliver to.
      const { data: current } = await admin
        .from("zoom_recordings")
        .select("client_id")
        .eq("tenant_id", recording.tenant_id)
        .eq("id", recording.id)
        .maybeSingle();
      return { ...match, clientId: current?.client_id ?? null };
    }
  }

  console.log(
    `[calendar-recording-match] matched "${match.eventTitle}" (${match.startDeltaMinutes}m)` +
      (match.clientName ? ` → client ${match.clientName}` : "") +
      (mayRename ? ` → "${match.meetingTopic}"` : " → title kept"),
  );
  return match;
}

/** Re-runs client matching when a row already has calendar_event_id but no client. */
function matchFromExistingCalendarEvent(
  recording: CalendarRecording,
  context: CalendarMatchContext,
): CalendarRecordingMatch | null {
  const event = context.events.find(
    (candidate) => candidate.id === recording.calendar_event_id,
  );
  if (!event?.id) {
    return null;
  }
  return chooseCalendarRecordingMatch(recording, [event], context.clients);
}
