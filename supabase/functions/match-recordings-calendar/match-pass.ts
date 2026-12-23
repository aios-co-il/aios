// deno-lint-ignore-file no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
import {
  chooseCalendarRecordingMatch,
  enrichRecordingFromCalendar,
  loadCalendarMatchContext,
  withBotMeetingUrls,
} from "../_shared/calendar-recording-match.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The pass's options: tenant, time range, dry run, row limit and preferred calendar user. */
export type MatchPassOptions = {
  tenantId: string;
  from: Date;
  to: Date;
  dryRun: boolean;
  limit: number;
  preferredUserId: string | null;
};

/** The tenant's unmatched recordings in the range, newest first, or the read error. */
async function unmatchedRecordings(admin: any, opts: MatchPassOptions) {
  return await admin
    .from("zoom_recordings")
    .select(
      "id, tenant_id, meeting_id, source, meeting_topic, topic_set_manually, start_time, duration, host_email, client_id, calendar_event_id, summary_scope",
    )
    .eq("tenant_id", opts.tenantId)
    .is("calendar_event_id", null)
    .gte("start_time", opts.from.toISOString())
    .lte("start_time", opts.to.toISOString())
    .order("start_time", { ascending: false })
    .limit(opts.limit);
}

/**
 * Matches the tenant's unmatched recordings to calendar events and, unless
 * dry run, applies each match. Returns the report body, or the read error.
 */
export async function runMatchPass(
  admin: any,
  opts: MatchPassOptions,
): Promise<{ report: Record<string, unknown> } | { error: string }> {
  const { data: rows, error } = await unmatchedRecordings(admin, opts);
  if (error) {
    return { error: error.message };
  }

  // One representative row per Zoom/Recall meeting; enrichment updates every
  // recording variant with the same meeting_id.
  const grouped = new Map<string, any>();
  for (const row of rows || []) {
    const key = row.meeting_id || row.id;
    if (!grouped.has(key)) {
      grouped.set(key, row);
    }
  }

  const context = await loadCalendarMatchContext(admin, {
    tenantId: opts.tenantId,
    timeMin: new Date(opts.from.getTime() - DAY_MS).toISOString(),
    timeMax: new Date(opts.to.getTime() + DAY_MS).toISOString(),
    preferredUserId: opts.preferredUserId,
  });

  const matches: Array<Record<string, unknown>> = [];
  const recordings = await withBotMeetingUrls(admin, opts.tenantId, [
    ...grouped.values(),
  ]);
  for (const recording of recordings) {
    const match = chooseCalendarRecordingMatch(
      recording,
      context.events,
      context.clients,
    );
    if (!match) {
      continue;
    }
    matches.push({
      recording_id: recording.id,
      meeting_id: recording.meeting_id,
      previous_name: recording.meeting_topic,
      event_title: match.eventTitle,
      event_start: match.eventStart,
      start_delta_minutes: match.startDeltaMinutes,
      client_id: match.clientId,
      client_name: match.clientName,
    });
    if (!opts.dryRun) {
      await enrichRecordingFromCalendar(admin, recording, {
        preferredUserId: opts.preferredUserId,
        context,
      });
    }
  }

  return {
    report: {
      success: true,
      dry_run: opts.dryRun,
      recordings_scanned: grouped.size,
      calendar_events_loaded: context.events.length,
      matches_found: matches.length,
      matches,
    },
  };
}
