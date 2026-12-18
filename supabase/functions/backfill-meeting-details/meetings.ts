import type { serviceClient } from "../_shared/supabase-clients.ts";
import type { SummarizedMeeting } from "./backfill.ts";
import type { BackfillParams } from "./params.ts";

/** One summarized recording per meeting, newest first, for this page. */
export async function summarizedMeetings(
  admin: ReturnType<typeof serviceClient>,
  params: BackfillParams,
): Promise<{ recordings: Array<SummarizedMeeting>; rowCount: number }> {
  const { data, error } = await admin
    .from("zoom_recordings")
    .select("id, meeting_id, meeting_topic, summary_md")
    .eq("tenant_id", params.tenantId)
    .not("summary_md", "is", null)
    .order("start_time", { ascending: false, nullsFirst: false })
    .range(params.offset, params.offset + params.limit - 1);
  if (error) {
    throw new Error(`recording list failed: ${error.message}`);
  }
  const rows = data ?? [];
  const seen = new Set<string>();
  const recordings: Array<SummarizedMeeting> = [];
  for (const rec of rows) {
    const key = rec.meeting_id || rec.id;
    if (seen.has(key) || !rec.summary_md) {
      continue;
    }
    seen.add(key);
    recordings.push({
      id: rec.id,
      meeting_topic: rec.meeting_topic,
      summary_md: rec.summary_md,
    });
  }
  return { recordings, rowCount: rows.length };
}
