// Case 1: Manual upload in Storage — prefer the low-bitrate audio sibling
// (chrome_extension recordings) so long meetings stay under the Whisper cap.
import { mediaKeys } from "../_shared/org-keys/media-keys.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { runTranscriptionEngine } from "../_shared/transcription-engines/run-engine.ts";
import { type EngineRecording, signedRecordingUrl } from "./engine-audio.ts";
import { refuseUnusableMedia } from "./media-checks.ts";
import { setTranscriptionStatus, touchProcessing } from "./recording-status.ts";
import { json } from "./respond.ts";
import { transcribeSingleFile } from "./single-file.ts";

// Under the 3 minutes after which the UI calls a quiet recording failed, and
// leaves the function's 400 seconds enough for the fallback path below.
const SCRIBE_TIMEOUT_MS = 150_000;

export async function respondWithSingleFile(
  supabase: any,
  recordingId: string,
  recording: any,
): Promise<Response> {
  if (!(recording.file_path || recording.audio_file_path)) {
    await setTranscriptionStatus(
      supabase,
      recordingId,
      "failed",
      undefined,
      "No audio source",
    );
    return json(
      { error: "No audio file or URL found for this recording" },
      400,
    );
  }
  const storagePath = recording.audio_file_path || recording.file_path;
  const scribeText = await transcribeWithNames(
    supabase,
    recording,
    storagePath,
  );
  if (scribeText) {
    await setTranscriptionStatus(
      supabase,
      recordingId,
      "completed",
      scribeText,
    );
    return json({ text: scribeText });
  }
  await touchProcessing(supabase, recordingId);
  const { data: fileData, error: dlError } = await supabase.storage
    .from("recordings")
    .download(storagePath);

  if (dlError || !fileData) {
    await setTranscriptionStatus(
      supabase,
      recordingId,
      "failed",
      undefined,
      "Failed to download from storage",
    );
    return json(
      {
        error:
          "Failed to download file from storage: " +
          (dlError?.message || "unknown"),
      },
      500,
    );
  }
  const audioBlob: Blob = fileData;
  const contentType = fileData.type || "audio/mp4";

  const refusal = await refuseUnusableMedia(
    supabase,
    recordingId,
    audioBlob,
    contentType,
  );
  if (refusal) {
    return refusal;
  }

  const text = await transcribeSingleFile(
    supabase,
    recordingId,
    audioBlob,
    contentType,
    await mediaKeys(supabase, recording.tenant_id),
  );
  await setTranscriptionStatus(supabase, recordingId, "completed", text);
  return json({ text });
}

/**
 * The file's transcript from Scribe v3, given Hebrew and the names of the org's
 * team and clients, so names are spelled right. Null when it fails: the
 * download path then transcribes the file or explains what is wrong with it.
 */
async function transcribeWithNames(
  admin: DbClient,
  recording: EngineRecording,
  storagePath: string,
): Promise<string | null> {
  try {
    const result = await runTranscriptionEngine(admin, "elevenlabs", {
      recording,
      audioUrl: await signedRecordingUrl(admin, storagePath),
      seconds: 0,
      reference: null,
      timeoutMs: SCRIBE_TIMEOUT_MS,
    });
    return result.text;
  } catch (err) {
    console.error(
      "[transcribe-recording] Scribe v3 failed, using the download path",
      err instanceof Error ? err.message : "Unknown error",
    );
    return null;
  }
}
