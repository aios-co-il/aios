/** One JSON line per pipeline step for Supabase log search (step, tenant, recording). */

export type MeetingPipelineLogScope =
  | "recording-pipeline"
  | "transcribe-recording"
  | "meeting-bot-finalize"
  | "meeting-summary-grok";

export interface MeetingPipelineLogPayload {
  step: string;
  tenant_id: string;
  recording_id: string | null;
  source: string | null;
  outcome: string;
  job_id?: string | null;
}

export function logMeetingPipeline(
  scope: MeetingPipelineLogScope,
  payload: MeetingPipelineLogPayload,
  level: "log" | "error" = "log",
): void {
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(`[${scope}]`, line);
  } else {
    console.log(`[${scope}]`, line);
  }
}

export function logRecordingPipeline(
  recording: {
    id: string;
    tenant_id: string;
    source?: string | null;
  },
  step: string,
  outcome: string,
  level: "log" | "error" = "log",
): void {
  logMeetingPipeline(
    "recording-pipeline",
    {
      step,
      tenant_id: recording.tenant_id,
      recording_id: recording.id,
      source: recording.source ?? null,
      outcome,
    },
    level,
  );
}

export function logMeetingBotStep(
  session: { tenant_id: string },
  recordingId: string | null,
  step: string,
  outcome: string,
  level: "log" | "error" = "log",
): void {
  logMeetingPipeline(
    "meeting-bot-finalize",
    {
      step,
      tenant_id: session.tenant_id,
      recording_id: recordingId,
      source: "meeting_bot",
      outcome,
    },
    level,
  );
}

type FinalizeResultLike = { outcome: string; detail: string };

/** Logs a meeting-bot-finalize step, then returns the same result object. */
export function logMeetingBotFinalize<T extends FinalizeResultLike>(
  session: { tenant_id: string },
  recordingId: string | null,
  step: string,
  result: T,
  level: "log" | "error" = "log",
): T {
  logMeetingPipeline(
    "meeting-bot-finalize",
    {
      step,
      tenant_id: session.tenant_id,
      recording_id: recordingId,
      source: "meeting_bot",
      outcome: result.outcome,
    },
    level,
  );
  return result;
}

export function logTranscribeRecording(
  recordingId: string | null,
  tenantId: string,
  source: string | null,
  step: string,
  outcome: string,
  level: "log" | "error" = "log",
): void {
  logMeetingPipeline(
    "transcribe-recording",
    {
      step,
      tenant_id: tenantId,
      recording_id: recordingId,
      source,
      outcome,
    },
    level,
  );
}

export function logMeetingSummaryGrok(
  tenantId: string,
  recordingId: string | null,
  jobId: string | null,
  step: string,
  outcome: string,
  level: "log" | "error" = "log",
): void {
  logMeetingPipeline(
    "meeting-summary-grok",
    {
      step,
      tenant_id: tenantId,
      recording_id: recordingId,
      source: "grok_bot",
      outcome,
      job_id: jobId,
    },
    level,
  );
}

export async function logTranscribeResponse(
  recordingId: string,
  tenantId: string,
  source: string | null,
  step: string,
  run: () => Promise<Response>,
): Promise<Response> {
  const response = await run();
  logTranscribeRecording(
    recordingId,
    tenantId,
    source,
    step,
    response.ok ? "ok" : `http_${response.status}`,
    response.ok ? "log" : "error",
  );
  return response;
}
