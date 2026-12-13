// Refuses a downloaded single file that is too large or is not media at all.
import { looksLikeTextContent, MAX_INLINE_FILE_SIZE } from "./audio-format.ts";
import { setTranscriptionStatus } from "./recording-status.ts";
import { json } from "./respond.ts";

/** The response that refuses the file, or null when it can be transcribed. */
export async function refuseUnusableMedia(
  supabase: any,
  recordingId: string,
  audioBlob: Blob,
  contentType: string,
): Promise<Response | null> {
  const sizeMB = audioBlob.size / (1024 * 1024);
  console.log(`📦 Audio prepared: ${sizeMB.toFixed(1)}MB, type=${contentType}`);

  if (audioBlob.size > MAX_INLINE_FILE_SIZE) {
    const msg = `Audio too large (${sizeMB.toFixed(1)}MB). Maximum supported: ${Math.round(MAX_INLINE_FILE_SIZE / 1024 / 1024)}MB.`;
    await setTranscriptionStatus(
      supabase,
      recordingId,
      "failed",
      undefined,
      msg,
    );
    return json({ error: msg }, 413);
  }

  // Validate it's actually media
  const headerBytes = new Uint8Array(
    await audioBlob.slice(0, 32).arrayBuffer(),
  );
  if (looksLikeTextContent(headerBytes)) {
    const preview = new TextDecoder().decode(headerBytes);
    console.error("❌ Downloaded content is text, not media:", preview);
    await setTranscriptionStatus(
      supabase,
      recordingId,
      "failed",
      undefined,
      "Downloaded content is text, not media",
    );
    return json(
      {
        error: "invalid_media",
        message:
          "תוכן ההקלטה שהתקבל אינו קובץ מדיה תקין. ייתכן שפג תוקף הקישור.",
      },
      200,
    );
  }
  return null;
}
