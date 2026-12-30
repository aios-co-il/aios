import {
  maybeCreateMarketingBrief,
  saveSummaryForTarget,
} from "../meeting-summary.ts";
import { generateMeetingSummary } from "../meeting-summary/generate.ts";
import { dispatchMeetingSummary } from "../meeting-summary/dispatch.ts";
import {
  markSummaryFailed,
  SUMMARY_THREAD_FAILED,
} from "../meeting-summary/summary-failure.ts";
import { tenantSummaryKey } from "../meeting-summary-openrouter.ts";
import { logRecordingPipeline } from "../meeting-pipeline-log.ts";
import type { RecordingRow } from "./types.ts";
import type { SummaryTarget } from "./summary-target.ts";

/** Hands off or generates the meeting summary and optional marketing brief. */
// deno-lint-ignore no-explicit-any
export async function deliverRecordingSummary(
  admin: any,
  opts: {
    recording: RecordingRow;
    recordingId: string;
    createdByUserId?: string | null;
    briefSource: string;
    transcription: string;
    recordingInfo: string;
    target: SummaryTarget;
    clientId: string | null;
    unrecognized: boolean;
    guessedCampaignerIds: Array<string>;
    openaiKey: string | null;
    /** `openaiKey` is the org's own. */
    ownKeys: boolean;
  },
): Promise<void> {
  const {
    recording,
    recordingId,
    createdByUserId,
    briefSource,
    transcription,
    recordingInfo,
    target,
    clientId,
    unrecognized,
    guessedCampaignerIds,
    openaiKey,
  } = opts;

  const dispatched = await dispatchMeetingSummary(admin, {
    tenantId: recording.tenant_id,
    userId: createdByUserId,
    recordingId,
    transcript: transcription,
    recordingInfo,
    targetType: target.targetType,
    targetId: target.targetId,
    targetName: target.targetName,
    clientId,
    briefSource,
    createdBy: createdByUserId,
    assignClientFromSummary: unrecognized,
    guessedCampaignerIds,
  });
  if (dispatched.ok) {
    console.log(
      "[recording-pipeline] summary handed off (Claude or Cursor)",
      dispatched.external_url,
    );
    return;
  }
  if (dispatched.reason === "thread_failed") {
    logRecordingPipeline(
      recording,
      "summary_dispatch",
      dispatched.reason,
      "error",
    );
    await markSummaryFailed(
      admin,
      { tenantId: recording.tenant_id, recordingId },
      SUMMARY_THREAD_FAILED,
    );
    return;
  }
  if (dispatched.reason !== "not_configured") {
    logRecordingPipeline(
      recording,
      "summary_dispatch",
      dispatched.reason,
      "error",
    );
  }

  if (!openaiKey) {
    logRecordingPipeline(
      recording,
      "summary",
      "openai_not_configured",
      "error",
    );
    return;
  }
  const { markdown: summary, model } = await generateMeetingSummary(
    {
      openaiKey,
      ownKeys: opts.ownKeys,
      openRouterKey: await tenantSummaryKey(admin, recording.tenant_id),
      tenantId: recording.tenant_id,
    },
    transcription,
    recordingInfo,
    "",
  );

  const { fileUrl } = await saveSummaryForTarget(admin, {
    tenant_id: recording.tenant_id,
    target_type: target.targetType,
    target_id: target.targetId,
    target_name: target.targetName,
    summary,
    recording_id: recordingId,
    created_by: createdByUserId ?? null,
    assign_client_from_summary: unrecognized,
    guessed_campaigner_ids: guessedCampaignerIds,
    model,
  });

  if (clientId) {
    await maybeCreateMarketingBrief(admin, openaiKey, {
      summary,
      tenant_id: recording.tenant_id,
      client_id: clientId,
      recording_id: recordingId,
      fileUrl,
      source: briefSource,
    });
  }
}
