import {
  maybeCreateMarketingBrief,
  saveSummaryForTarget,
} from "../meeting-summary.ts";
import { generateMeetingSummary } from "../meeting-summary/generate.ts";
import { dispatchMeetingSummary } from "../meeting-summary/dispatch.ts";
import { tenantSummaryKey } from "../meeting-summary-openrouter.ts";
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
    openaiKey: string | null;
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
  });
  if (dispatched.ok) {
    console.log(
      "[recording-pipeline] summary handed off (Claude or Cursor)",
      dispatched.external_url,
    );
    return;
  }
  if (dispatched.reason !== "not_configured") {
    console.error(
      "[recording-pipeline] summary hand-off failed:",
      dispatched.reason,
      dispatched.detail || "",
    );
  }

  if (!openaiKey) {
    console.error("[recording-pipeline] OPENAI_API_KEY not configured");
    return;
  }
  const { markdown: summary, model } = await generateMeetingSummary(
    {
      openaiKey,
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
