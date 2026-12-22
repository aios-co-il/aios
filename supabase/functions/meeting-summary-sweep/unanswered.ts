import type { DbClient } from "../_shared/supabase-clients.ts";
import { meetingSummaryJobFromMetadata } from "../_shared/meeting-summary-prompts.ts";
import {
  markSummaryFailed,
  SUMMARY_THREAD_UNANSWERED,
} from "../_shared/meeting-summary/summary-failure.ts";
import type { OverdueRequest } from "./claim.ts";

/** Marks the claimed request's recording as still waiting on the summary thread; no model runs. */
export async function markUnanswered(
  sb: DbClient,
  request: OverdueRequest,
): Promise<void> {
  const job = meetingSummaryJobFromMetadata(request.summary_job);
  if (!job) {
    throw new Error("the request has no usable summary job");
  }
  await markSummaryFailed(
    sb,
    { tenantId: request.tenant_id, recordingId: job.recording_id },
    SUMMARY_THREAD_UNANSWERED,
    request.created_at,
  );
}
