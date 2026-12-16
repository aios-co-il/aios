// Saves a Cursor or Claude thread reply onto the recording and client.
import { resolveOpenAIKey } from "../ai.ts";
import {
  maybeCreateMarketingBrief,
  saveSummaryForTarget,
  type SaveSummaryOptions,
} from "../meeting-summary.ts";
import { copyToMeetingRecordings } from "./meeting-copy.ts";
import { splitClaudeSummaryAnswer } from "./claude-answer.ts";
import { meetingSummaryJobFromMetadata } from "../meeting-summary-prompts.ts";

/** Stores the agent's summary markdown and optional inline extras on the recording. */
export async function persistMeetingSummaryReply(
  // deno-lint-ignore no-explicit-any
  admin: any,
  metadata: unknown,
  summary: string,
  extras?: SaveSummaryOptions["extras"],
): Promise<boolean> {
  const job = meetingSummaryJobFromMetadata(metadata);
  if (!job || !summary.trim()) {
    return false;
  }

  let summaryMd = summary;
  let resolvedExtras = extras;
  if (resolvedExtras === undefined) {
    const split = splitClaudeSummaryAnswer(summary);
    summaryMd = split.summary;
    if (split.extras) {
      resolvedExtras = split.extras;
      console.log("[meeting-summary] inline extras from agent reply", {
        tenantId: job.tenant_id,
        recordingId: job.recording_id,
        taskCount: split.extras.tasks.length,
      });
    }
  }

  const { fileUrl } = await saveSummaryForTarget(admin, {
    tenant_id: job.tenant_id,
    target_type: job.target_type,
    target_id: job.target_id,
    target_name: job.target_name,
    summary: summaryMd,
    recording_id: job.recording_id,
    created_by: job.created_by,
    assign_client_from_summary: job.assign_client_from_summary,
    extras: resolvedExtras,
  });

  await copyToMeetingRecordings(
    admin,
    { tenantId: job.tenant_id, recordingId: job.recording_id },
    summaryMd,
    fileUrl,
  ).catch((error) =>
    console.error("[meeting-summary] sibling copy failed", error),
  );

  if (job.target_type === "client") {
    const openaiKey = await resolveOpenAIKey();
    if (openaiKey) {
      await maybeCreateMarketingBrief(admin, openaiKey, {
        summary: summaryMd,
        tenant_id: job.tenant_id,
        client_id: job.target_id,
        recording_id: job.recording_id,
        fileUrl,
        source: job.brief_source,
      });
    }
  }
  return true;
}
