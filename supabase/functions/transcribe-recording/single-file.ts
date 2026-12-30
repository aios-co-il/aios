import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { aiDiarizeTranscribe } from "../_shared/ai.ts";
import type { MediaKeys } from "../_shared/org-keys/media-keys.ts";
import { geminiAudioFormat } from "./audio-format.ts";
import { formatDiarizedTranscript } from "./diarized-transcript.ts";
import { transcribeBlob } from "./whisper.ts";

/**
 * Transcribes a single-file recording verbatim with Scribe speaker separation.
 * Whisper (no speakers, weaker Hebrew) is only the fallback for a missing
 * ElevenLabs key or a Scribe failure, so the recording still gets a text.
 */
export async function transcribeSingleFile(
  supabase: ReturnType<typeof createClient>,
  recordingId: string,
  audioBlob: Blob,
  contentType: string,
  keys: MediaKeys,
): Promise<string> {
  console.log(
    `🗣️ Transcribing ${(audioBlob.size / 1024 / 1024).toFixed(1)}MB via Scribe (diarized)`,
  );
  const segments = await aiDiarizeTranscribe(audioBlob, {
    key: keys.elevenLabs,
    filename: `recording.${geminiAudioFormat(contentType)}`,
  });
  if (segments) {
    return formatDiarizedTranscript(segments);
  }

  console.error(
    "🗣️ Scribe unavailable (no ELEVENLABS_API_KEY or Scribe error) — falling back to Whisper without speakers",
  );
  return await transcribeBlob(
    supabase,
    recordingId,
    audioBlob,
    contentType,
    keys,
  );
}
