// Case 1: Manual upload in Storage — prefer the low-bitrate audio sibling
// (chrome_extension recordings) so long meetings stay under the Whisper cap.
import { refuseUnusableMedia } from "./media-checks.ts";
import { setTranscriptionStatus } from "./recording-status.ts";
import { json } from "./respond.ts";
import { transcribeSingleFile } from "./single-file.ts";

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
  );
  await setTranscriptionStatus(supabase, recordingId, "completed", text);
  return json({ text });
}
