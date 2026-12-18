/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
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
  if (!recording.start_time || recording.calendar_event_id) {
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
  const match = chooseCalendarRecordingMatch(
    recording,
    context.events,
    context.clients,
  );
  if (!match) {
    return null;
  }

  const updates: Record<string, unknown> = {
    meeting_topic: match.eventTitle,
    calendar_event_id: match.eventId,
    calendar_matched_at: new Date().toISOString(),
  };

  let query = admin
    .from("zoom_recordings")
    .update(updates)
    .eq("tenant_id", recording.tenant_id);
  query = recording.meeting_id
    ? query.eq("meeting_id", recording.meeting_id)
    : query.eq("id", recording.id);
  const { error } = await query;
  if (error) {
    console.error("[calendar-recording-match] recording update failed", error);
    return null;
  }

  if (!recording.client_id && match.clientId) {
    let clientQuery = admin
      .from("zoom_recordings")
      .update({ client_id: match.clientId, suggested_client_id: null })
      .eq("tenant_id", recording.tenant_id)
      .is("client_id", null);
    clientQuery = recording.meeting_id
      ? clientQuery.eq("meeting_id", recording.meeting_id)
      : clientQuery.eq("id", recording.id);
    const { error: clientError } = await clientQuery;
    if (clientError) {
      console.error(
        "[calendar-recording-match] client assignment failed",
        clientError,
      );
    }
  }

  console.log(
    `[calendar-recording-match] matched "${match.eventTitle}" (${match.startDeltaMinutes}m)` +
      (match.clientName ? ` → client ${match.clientName}` : ""),
  );
  return match;
}
