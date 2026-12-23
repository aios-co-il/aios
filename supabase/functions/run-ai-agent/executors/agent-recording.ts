// The recordings transcribe_recording keeps: the file, its row and the start of its transcription.
import type { ToolExecutionContext } from "../tool-context.ts";
import { MANUAL_RECORDING_TOPIC } from "../../_shared/manual-recording-topic.ts";

/** Marks the recordings this tool created: it reads the transcripts of no others. */
export const MEETING_ID_PREFIX = "manual_agent_";

/** Keeps the file and its row; a row that fails takes the file back out. */
export async function saveRecording(
  file: { bytes: Uint8Array; mime: string; title?: string },
  { supabase, tenantId }: ToolExecutionContext,
): Promise<string> {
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
    meeting_id: `${MEETING_ID_PREFIX}${recordingId}`,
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
  return recordingId;
}

/** Runs transcribe-recording, which writes the transcript or its own failure on the row. */
export async function startTranscription(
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
