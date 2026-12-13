// Writes the summary with the model when no thread or Cursor took it.
import { AiHttpError } from "../_shared/meeting-summary/generate.ts";
import { writeSummaryInBackground } from "./background-summary.ts";
import { json } from "./http.ts";
import { type WriteSummaryInput, writeSummary } from "./write-summary.ts";

/**
 * A recording's summary is written after the reply: a long meeting takes
 * longer than the gateway waits (AIO-581), and the UI polls the recording.
 * requested_at is the server's clock, which also stamps summary_generated_at,
 * so a skewed browser clock cannot miss the result. Pasted notes are written inline.
 */
export async function writeOnModel(
  input: WriteSummaryInput,
): Promise<Response> {
  if (input.recordingId) {
    const requestedAt = new Date().toISOString();
    writeSummaryInBackground(input);
    return json({
      success: true,
      pending: true,
      channel: "model",
      requested_at: requestedAt,
    });
  }
  try {
    const written = await writeSummary(input);
    return json({
      success: true,
      summary: written.summary,
      file_url: written.fileUrl,
      file_name: written.fileName,
      marketing_brief_created: written.marketingBriefCreated,
      marketing_work_item_id: written.marketingWorkItemId,
    });
  } catch (err) {
    if (err instanceof AiHttpError) {
      return json({ error: err.message }, err.status);
    }
    throw err;
  }
}
