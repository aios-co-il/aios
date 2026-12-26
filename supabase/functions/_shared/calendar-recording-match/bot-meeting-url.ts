/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
import type { CalendarRecording } from "./types.ts";

/** Adds the link the meeting bot joined to one tenant's recordings; other sources come back unchanged. */
export async function withBotMeetingUrls<T extends CalendarRecording>(
  // deno-lint-ignore no-explicit-any
  admin: any,
  tenantId: string,
  recordings: Array<T>,
): Promise<Array<T>> {
  const botIds = recordings
    .filter((recording) => recording.source === "meeting_bot")
    .map((recording) => recording.meeting_id)
    .filter(Boolean);
  if (botIds.length === 0) {
    return recordings;
  }
  const { data, error } = await admin
    .from("meeting_bot_sessions")
    .select("external_bot_id, meeting_url")
    .eq("tenant_id", tenantId)
    .in("external_bot_id", botIds);
  if (error) {
    console.error("[calendar-recording-match] bot link read failed", error);
    return recordings;
  }
  const urls = new Map<string, string>(
    (data ?? []).map(
      (row: { external_bot_id: string; meeting_url: string }) => [
        row.external_bot_id,
        row.meeting_url,
      ],
    ),
  );
  return recordings.map((recording) =>
    recording.source === "meeting_bot"
      ? {
          ...recording,
          meeting_url: urls.get(recording.meeting_id ?? "") ?? null,
        }
      : recording,
  );
}
