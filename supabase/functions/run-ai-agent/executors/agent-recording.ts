// The recordings transcribe_recording works on: the file, its row, its transcription and,
// unless it is kept, the removal of its file.
import type { ToolExecutionContext } from "../tool-context.ts";
import { MANUAL_RECORDING_TOPIC } from "../../_shared/manual-recording-topic.ts";
import { TRANSCRIPT_ONLY_PREFIX } from "../../_shared/transcript-only-recordings.ts";

/** Marks the recordings this tool was asked to keep on the recordings screen. */
const KEPT_PREFIX = "manual_kept_";

/** PostgREST `or` filter: the recordings this tool created. It reads the transcripts of no others. */
export const AGENT_RECORDINGS_FILTER = `meeting_id.like.${TRANSCRIPT_ONLY_PREFIX}*,meeting_id.like.${KEPT_PREFIX}*`;

/** A stored recording; one that is not kept loses its file once it was transcribed. */
export type AgentRecording = { id: string; path: string; keep: boolean };

/** Keeps the file and its row; a row that fails takes the file back out. */
export async function saveRecording(
  file: { bytes: Uint8Array; mime: string; title?: string; keep: boolean },
  { supabase, tenantId }: ToolExecutionContext,
): Promise<AgentRecording> {
  const recordingId = crypto.randomUUID();
  const extension = file.mime.split("/")[1].replace(/^x-/, "");
  const path = `${tenantId}/agent/${recordingId}.${extension}`;
  const bucket = supabase.storage.from("recordings");
  const { error: uploadError } = await bucket.upload(path, file.bytes, {
    contentType: file.mime,
  });
  if (uploadError) {
    throw uploadError;
  }

  const { error } = await supabase.from("zoom_recordings").insert({
    id: recordingId,
    tenant_id: tenantId,
    meeting_id: `${file.keep ? KEPT_PREFIX : TRANSCRIPT_ONLY_PREFIX}${recordingId}`,
    meeting_topic: file.title || MANUAL_RECORDING_TOPIC,
    start_time: new Date().toISOString(),
    source: "manual",
    recording_type: file.mime.startsWith("audio/") ? "audio_only" : "manual",
    file_path: path,
    file_size: file.bytes.length,
    transcription_status: "processing",
  });
  if (error) {
    const { error: removeError } = await bucket.remove([path]);
    if (removeError) {
      console.error(
        `[transcribe_recording] file of a failed insert was left: ${removeError.message}`,
      );
    }
    throw error;
  }
  return { id: recordingId, path, keep: file.keep };
}

/** Transcribes the recording, then drops the file of one that is not kept: only its text stays. */
export async function transcribeAgentRecording(
  recording: AgentRecording,
  context: ToolExecutionContext,
): Promise<void> {
  await runTranscription(recording.id, context);
  if (!recording.keep && (await transcriptStored(recording.id, context))) {
    await dropFile(recording, context);
  }
}

/** Whether the transcript reached the row: until then the file is the only copy to retry from. */
async function transcriptStored(
  recordingId: string,
  { supabase, tenantId }: ToolExecutionContext,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("zoom_recordings")
    .select("transcription_status")
    .eq("tenant_id", tenantId)
    .eq("id", recordingId)
    .maybeSingle();
  if (error || data?.transcription_status !== "completed") {
    console.error(
      `[transcribe_recording] ${recordingId} keeps its file, no transcript stored: ${error?.message ?? data?.transcription_status}`,
    );
    return false;
  }
  return true;
}

/** Takes the file out of the bucket; a file that stays keeps its path on the row. */
async function dropFile(
  { id, path }: AgentRecording,
  { supabase, tenantId }: ToolExecutionContext,
): Promise<void> {
  const { error: removeError } = await supabase.storage
    .from("recordings")
    .remove([path]);
  if (removeError) {
    console.error(
      `[transcribe_recording] ${id} file was left: ${removeError.message}`,
    );
    return;
  }
  const { error } = await supabase
    .from("zoom_recordings")
    .update({ file_path: null, file_size: null })
    .eq("tenant_id", tenantId)
    .eq("id", id);
  if (error) {
    console.error(
      `[transcribe_recording] ${id} still names its removed file: ${error.message}`,
    );
  }
}

/** Runs transcribe-recording, which writes the transcript or its own failure on the row. */
async function runTranscription(
  recordingId: string,
  {
    supabase,
    tenantId,
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
  }: ToolExecutionContext,
): Promise<void> {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/transcribe-recording`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        },
        body: JSON.stringify({ recording_id: recordingId }),
      },
    );
    await response.body?.cancel();
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
  } catch (cause) {
    console.error(`[transcribe_recording] ${recordingId}: ${String(cause)}`);
    const { error } = await supabase
      .from("zoom_recordings")
      .update({
        transcription_status: "failed",
        transcription_error: "התמלול לא התחיל",
      })
      .eq("tenant_id", tenantId)
      .eq("id", recordingId)
      // transcribe-recording's own, more exact failure stays.
      .eq("transcription_status", "processing");
    if (error) {
      console.error(
        `[transcribe_recording] ${recordingId} not marked failed: ${error.message}`,
      );
    }
  }
}
