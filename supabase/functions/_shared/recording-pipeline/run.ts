// Shared post-recording pipeline: transcribe → match client → summary → brief.
import { mediaKeys } from "../org-keys/media-keys.ts";
import { logRecordingPipeline } from "../meeting-pipeline-log.ts";
import { enrichRecordingFromCalendar } from "../calendar-recording-match.ts";
import { assignRecordingScope } from "./assign-scope.ts";
import { deliverRecordingSummary } from "./deliver-summary.ts";
import { resolveSummaryTarget } from "./summary-target.ts";
import type { RunRecordingPipelineOpts } from "./types.ts";

// deno-lint-ignore no-explicit-any
export async function runRecordingPipeline(
  admin: any,
  opts: RunRecordingPipelineOpts,
): Promise<void> {
  const { recording, createdByUserId, briefSource, skipTranscribe } = opts;
  const recording_id = recording.id;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[recording-pipeline] missing Supabase env");
    return;
  }

  const calendarMatch = await enrichRecordingFromCalendar(admin, recording, {
    preferredUserId: createdByUserId,
  });
  const typedTopic = recording.topic_set_manually && recording.meeting_topic;
  const meetingTopic =
    typedTopic ||
    calendarMatch?.meetingTopic ||
    calendarMatch?.eventTitle ||
    recording.meeting_topic;
  const clientId = recording.client_id || calendarMatch?.clientId || null;
  const leadId = recording.lead_id || null;
  const campaignerIds = recording.campaigner_ids || [];
  const agencyId = recording.agency_id || null;
  let summaryScope = recording.summary_scope || "auto";

  if (calendarMatch?.clientId && !recording.client_id) {
    summaryScope = "client";
  }

  let transcription: string | null = recording.transcription;
  if (!transcription && !skipTranscribe) {
    const transcribeResponse = await fetch(
      `${supabaseUrl}/functions/v1/transcribe-recording`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify({ recording_id }),
      },
    );
    if (!transcribeResponse.ok) {
      await transcribeResponse.text();
      logRecordingPipeline(recording, "transcribe", "failed", "error");
      return;
    }
    const transcribeResult = await transcribeResponse.json();
    transcription =
      transcribeResult.text || transcribeResult.transcription || null;
  }

  if (!transcription?.trim()) {
    logRecordingPipeline(recording, "transcribe", "empty");
    return;
  }

  const { openai: openaiKey, ownKeys } = await mediaKeys(
    admin,
    recording.tenant_id,
  );
  const scope = await assignRecordingScope(admin, {
    recording,
    recordingId: recording_id,
    openaiKey,
    meetingTopic,
    transcription,
    calendarMatch,
    clientId,
    leadId,
    campaignerIds,
    agencyId,
    summaryScope,
  });

  const recordingInfo = `נושא הפגישה: ${meetingTopic || "לא צוין"}
תאריך: ${recording.start_time ? new Date(recording.start_time).toLocaleDateString("he-IL") : "לא צוין"}
משך: ${recording.duration ? recording.duration + " דקות" : "לא צוין"}
מארח: ${recording.host_email || "לא צוין"}`;

  const target = await resolveSummaryTarget(admin, {
    tenantId: recording.tenant_id,
    clientId: scope.clientId,
    leadId,
    campaignerIds: scope.campaignerIds,
    agencyId: scope.agencyId,
    summaryScope: scope.summaryScope,
  });
  if (!target) {
    logRecordingPipeline(recording, "summary", "no_agency", "error");
    return;
  }

  await deliverRecordingSummary(admin, {
    recording,
    recordingId: recording_id,
    createdByUserId,
    briefSource,
    transcription,
    recordingInfo,
    target,
    clientId: scope.clientId,
    unrecognized: scope.unrecognized,
    guessedCampaignerIds: scope.guessedCampaignerIds,
    openaiKey,
    ownKeys,
  });
}
