/**
 * Writes a claimed request's summary with the platform model (aios#1769): the same engine the
 * pipeline uses when no summary thread is set up, saved the way the thread's answer would be.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { resolveOpenAIKey } from "../_shared/ai.ts";
import { tenantSummaryKey } from "../_shared/meeting-summary-openrouter.ts";
import { generateMeetingSummary } from "../_shared/meeting-summary/generate.ts";
import { persistMeetingSummaryReply } from "../_shared/meeting-summary-cursor.ts";
import { meetingSummaryJobFromMetadata } from "../_shared/meeting-summary-prompts.ts";
import type { OverdueRequest } from "./claim.ts";

/** Generates and saves the summary; throws when the job, transcript or key is missing. */
export async function writeOverdueSummary(
  sb: DbClient,
  request: OverdueRequest,
): Promise<void> {
  const job = meetingSummaryJobFromMetadata(request.summary_job);
  if (!job) {
    throw new Error("the request has no usable summary job");
  }
  const recording = await loadRecording(
    sb,
    request.tenant_id,
    job.recording_id,
  );
  const openaiKey = await resolveOpenAIKey();
  if (!openaiKey) {
    throw new Error("no OpenAI key");
  }

  const { markdown, model } = await generateMeetingSummary(
    {
      openaiKey,
      openRouterKey: await tenantSummaryKey(sb, request.tenant_id),
      tenantId: request.tenant_id,
    },
    recording.transcription,
    recordingInfo(recording),
    "",
  );
  if (!(await persistMeetingSummaryReply(sb, request.summary_job, markdown))) {
    throw new Error("the summary was not saved");
  }
  const { error } = await sb
    .from("zoom_recordings")
    .update({ summary_model: model })
    .eq("tenant_id", request.tenant_id)
    .eq("id", job.recording_id);
  if (error) {
    throw new Error(`summary_model not saved: ${error.message}`);
  }
}

type SweepRecording = {
  transcription: string;
  meeting_topic: string | null;
  start_time: string | null;
  duration: number | null;
};

/** The recording's transcript and details; throws when it has no transcript. */
async function loadRecording(
  sb: DbClient,
  tenantId: string,
  recordingId: string,
): Promise<SweepRecording> {
  const { data, error } = await sb
    .from("zoom_recordings")
    .select("transcription, meeting_topic, start_time, duration")
    .eq("tenant_id", tenantId)
    .eq("id", recordingId)
    .maybeSingle();
  if (error) {
    throw new Error(`recording lookup: ${error.message}`);
  }
  if (!data?.transcription) {
    throw new Error("the recording has no transcript");
  }
  return { ...data, transcription: data.transcription };
}

/** The meeting details the summary prompt opens with, as the pipeline writes them. */
function recordingInfo(recording: SweepRecording): string {
  const date = recording.start_time
    ? new Date(recording.start_time).toLocaleDateString("he-IL")
    : "לא צוין";
  return [
    `נושא הפגישה: ${recording.meeting_topic || "לא צוין"}`,
    `תאריך: ${date}`,
    `משך: ${recording.duration ? `${recording.duration} דקות` : "לא צוין"}`,
  ].join("\n");
}
