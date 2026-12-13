// Copies a saved summary to every recording of the same meeting, so every card shows it (AIO-581, aios#1769).
import type { DbClient } from "../supabase-clients.ts";

/** The recording whose summary was just saved. */
export interface SummarySource {
  tenantId: string;
  recordingId?: string | null;
}

/**
 * Copies the summary, its file and the short summary, tasks and model the save
 * wrote on the source recording. Throws when the copy fails, so the caller logs it.
 */
export async function copyToMeetingRecordings(
  admin: DbClient,
  source: SummarySource,
  summary: string,
  fileUrl: string,
): Promise<void> {
  const { data: rec, error } = await admin
    .from("zoom_recordings")
    .select("meeting_id, summary_short, summary_tasks, summary_model")
    .eq("tenant_id", source.tenantId)
    .eq("id", source.recordingId ?? "")
    .maybeSingle();
  if (error || !rec?.meeting_id) {
    if (error) {
      console.error("[meeting-summary] meeting lookup failed", error);
    }
    return;
  }

  const { error: copyError } = await admin
    .from("zoom_recordings")
    .update({
      summary_md: summary,
      summary_file_url: fileUrl,
      summary_generated_at: new Date().toISOString(),
      summary_short: rec.summary_short,
      summary_tasks: rec.summary_tasks,
      summary_model: rec.summary_model,
    })
    .eq("tenant_id", source.tenantId)
    .eq("meeting_id", rec.meeting_id);
  if (copyError) {
    throw new Error(
      `copying the summary to the meeting's recordings failed: ${copyError.message}`,
    );
  }
}
