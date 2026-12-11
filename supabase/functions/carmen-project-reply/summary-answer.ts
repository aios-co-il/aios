/**
 * A meeting-summary request's answer (aios#1769): the summary thread's text is saved on the
 * recording and its target the way a Cursor summary is, with the short version and tasks the
 * thread wrote after the extras marker, and nothing is sent to a chat. The
 * request's conversation only logs that the summary arrived.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { persistMeetingSummaryReply } from "../_shared/meeting-summary-cursor.ts";
import { meetingSummaryJobFromMetadata } from "../_shared/meeting-summary-prompts.ts";
import { splitClaudeSummaryAnswer } from "../_shared/meeting-summary/claude-answer.ts";
import { markReplied, saveAnswer } from "./answer-store.ts";
import type { ProjectRequest } from "./request.ts";

/** The model name a summary from the project thread is saved with. */
export const PROJECT_SUMMARY_MODEL = "claude (project thread)";

/** What the project's reply call gets back for a summary. */
export type SummaryAnswerResult = { ok: boolean; saved: boolean };

/** Saves the summary on the recording; saved is false when the request's job is unusable. */
export async function saveSummaryAnswer(
  sb: DbClient,
  request: ProjectRequest,
  answer: string,
  logger: Pick<Console, "error">,
): Promise<SummaryAnswerResult> {
  const job = meetingSummaryJobFromMetadata(request.summary_job);
  // The thread writes the short version and tasks itself; null (missing) is saved as such
  // rather than asking a paid model for them.
  const { summary, extras } = splitClaudeSummaryAnswer(answer);
  // The job was written with the request, but a job naming another tenant is never saved.
  if (
    !job ||
    job.tenant_id !== request.tenant_id ||
    !(await persistMeetingSummaryReply(
      sb,
      request.summary_job,
      summary,
      extras,
    ))
  ) {
    logger.error(
      `[carmen-project-reply] summary request ${request.id} has no usable job`,
    );
    return { ok: false, saved: false };
  }
  await recordSummaryModel(sb, job.tenant_id, job.recording_id, logger);
  await markReplied(sb, request, logger);
  await saveAnswer(
    sb,
    request,
    `📝 הסיכום של ${job.target_name} נשמר על ההקלטה.`,
    [],
  );
  return { ok: true, saved: true };
}

/** Marks the recording's summary as written by the project thread. */
async function recordSummaryModel(
  sb: DbClient,
  tenantId: string,
  recordingId: string,
  logger: Pick<Console, "error">,
): Promise<void> {
  const { error } = await sb
    .from("zoom_recordings")
    .update({ summary_model: PROJECT_SUMMARY_MODEL })
    .eq("tenant_id", tenantId)
    .eq("id", recordingId);
  if (error) {
    logger.error(
      `[carmen-project-reply] summary_model for ${recordingId}: ${error.message}`,
    );
  }
}
