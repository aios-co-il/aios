// Writes the recording's transcription status, so the UI can follow progress.

export async function setTranscriptionStatus(
  supabase: any,
  recordingId: string,
  status: string,
  transcription?: string,
  error?: string,
) {
  const update: any = { transcription_status: status };
  if (transcription !== undefined) {
    update.transcription = transcription;
  }
  if (error !== undefined) {
    update.transcription_error = error;
  }

  const { error: dbError } = await supabase
    .from("zoom_recordings")
    .update(update)
    .eq("id", recordingId);

  if (dbError) {
    console.error("⚠️ Failed to update transcription status:", dbError.message);
  }
}

// Bump updated_at while a multi-chunk transcription runs so the UI's
// stale-processing detector (3 min without change → mark failed) stays quiet.
export async function touchProcessing(supabase: any, recordingId: string) {
  await supabase
    .from("zoom_recordings")
    .update({
      transcription_status: "processing",
      updated_at: new Date().toISOString(),
    })
    .eq("id", recordingId);
}
