import type { DbClient } from "../supabase-clients.ts";

/** Shown when the org's summary thread did not take the request; nothing was written. */
export const SUMMARY_THREAD_FAILED =
  "הסיכום לא נשלח לכתיבה כי פרויקט הסיכומים לא זמין כרגע. הסיכום הקודם נשמר, ואפשר ללחוץ שוב בעוד כמה דקות.";

/** Saved when the org's summary thread has not answered in time; a late answer still lands. */
export const SUMMARY_THREAD_UNANSWERED =
  "פרויקט הסיכומים עוד לא החזיר סיכום. הוא יישמר כשיגיע, ואפשר ללחוץ שוב על סכם מחדש.";

/**
 * Marks that the summary requested at `requestedAt` was not written, and why. A summary saved since
 * then stays unmarked, and a newer attempt's wait ignores the mark. Logs, and does not throw.
 */
export async function markSummaryFailed(
  sb: DbClient,
  input: { tenantId: string; recordingId: string },
  message: string,
  requestedAt: string = new Date().toISOString(),
): Promise<void> {
  const { error } = await sb
    .from("zoom_recordings")
    .update({ summary_failed_at: requestedAt, summary_error: message })
    .eq("tenant_id", input.tenantId)
    .eq("id", input.recordingId)
    .or(
      `summary_generated_at.is.null,summary_generated_at.lt."${requestedAt}"`,
    );
  if (error) {
    console.error(
      "[meeting-summary] could not record the summary failure",
      input.recordingId,
      error.message,
    );
  }
}
