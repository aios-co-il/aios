// Saves a Cursor or Claude thread reply onto the recording and client.
import { payingOpenAiKey } from "../org-keys/key-settings.ts";
import {
  maybeCreateMarketingBrief,
  saveSummaryForTarget,
  type SaveSummaryOptions,
} from "../meeting-summary.ts";
import { copyToMeetingRecordings } from "./meeting-copy.ts";
import { splitClaudeSummaryAnswer } from "./claude-answer.ts";
import { meetingSummaryJobFromMetadata } from "../meeting-summary-prompts.ts";

/** When extras are not passed separately, strip `---extras---` JSON from the agent reply. */
export function applyInlineExtrasSplit(
  summary: string,
  extras?: SaveSummaryOptions["extras"],
): {
  summaryMd: string;
  resolvedExtras: SaveSummaryOptions["extras"] | undefined;
} {
  if (extras !== undefined) {
    return { summaryMd: summary, resolvedExtras: extras };
  }
  const split = splitClaudeSummaryAnswer(summary);
  return {
    summaryMd: split.summary,
    resolvedExtras: split.extras ?? undefined,
  };
}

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

  const { summaryMd, resolvedExtras } = applyInlineExtrasSplit(summary, extras);
  if (!summaryMd.trim()) {
    return false;
  }
  if (extras === undefined && resolvedExtras) {
    console.log("[meeting-summary] inline extras from agent reply", {
      tenantId: job.tenant_id,
      recordingId: job.recording_id,
      taskCount: resolvedExtras.tasks.length,
    });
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
    guessed_campaigner_ids: job.guessed_campaigner_ids,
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
    const openaiKey = await payingOpenAiKey(admin, job.tenant_id);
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
