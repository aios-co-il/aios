// Writes a recording's summary with the tenant's model and saves it (AIO-581).
// Runs after the HTTP response for a recording, because a long meeting takes
// longer to summarize than the gateway waits for a reply.
import {
  maybeCreateMarketingBrief,
  saveSummaryForTarget,
} from "../_shared/meeting-summary.ts";
import { generateMeetingSummary } from "../_shared/meeting-summary/generate.ts";
import { tenantSummaryKey } from "../_shared/meeting-summary-openrouter.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { copyToMeetingRecordings } from "../_shared/meeting-summary/meeting-copy.ts";
import { assignRecording } from "./recording-updates.ts";

export type SummaryTargetType = "client" | "lead" | "campaigner" | "agency";

export interface WriteSummaryInput {
  openaiKey: string;
  /** `openaiKey` is the org's own. */
  ownKeys: boolean;
  tenantId: string;
  userId: string;
  recordingId: string | null;
  transcript: string;
  recordingInfo: string;
  focusPrompt: string;
  targetType: SummaryTargetType;
  targetId: string;
  targetName: string;
  targetAgencyId: string | null;
}

export interface WrittenSummary {
  summary: string;
  fileUrl: string;
  fileName: string;
  marketingBriefCreated: boolean;
  marketingWorkItemId: string | null;
}

/**
 * Generates the summary, saves the DOCX and the summary on every recording of
 * the meeting, assigns the recording to the target and creates a marketing
 * brief for a client meeting. Throws on a model or storage failure.
 */
export async function writeSummary(
  input: WriteSummaryInput,
): Promise<WrittenSummary> {
  const admin = serviceClient();
  const { markdown: summary, model } = await generateMeetingSummary(
    {
      openaiKey: input.openaiKey,
      ownKeys: input.ownKeys,
      openRouterKey: await tenantSummaryKey(admin, input.tenantId),
      tenantId: input.tenantId,
    },
    input.transcript,
    input.recordingInfo,
    input.focusPrompt,
  );
  const { fileUrl, fileName } = await saveSummaryForTarget(admin, {
    tenant_id: input.tenantId,
    target_type: input.targetType,
    target_id: input.targetId,
    target_name: input.targetName,
    summary,
    recording_id: input.recordingId,
    created_by: input.userId,
    model,
  });
  if (input.recordingId) {
    await assignRecording(admin, input);
    await copyToMeetingRecordings(admin, input, summary, fileUrl);
  }
  const brief =
    input.targetType === "client"
      ? await maybeCreateMarketingBrief(admin, input.openaiKey, {
          summary,
          tenant_id: input.tenantId,
          client_id: input.targetId,
          recording_id: input.recordingId,
          fileUrl,
          source: "zoom_meeting",
        })
      : { created: false, workItemId: null };
  return {
    summary,
    fileUrl,
    fileName,
    marketingBriefCreated: brief.created,
    marketingWorkItemId: brief.workItemId,
  };
}
