// Whisper transcription of one file, split into chunks when it is too large.
import type { MediaKeys } from "../_shared/org-keys/media-keys.ts";
import { meetingWhisperTranscribe } from "./meeting-whisper.ts";
import { geminiAudioFormat, WHISPER_MAX_BYTES } from "./audio-format.ts";
import { touchProcessing } from "./recording-status.ts";
import { splitOversizedBlob } from "./split-audio.ts";

async function whisperTranscribe(
  audioBlob: Blob,
  contentType: string,
  keys: MediaKeys,
): Promise<string> {
  const sizeMB = audioBlob.size / (1024 * 1024);
  if (audioBlob.size > WHISPER_MAX_BYTES) {
    throw new Error(
      `Recording too large to transcribe in one request (${sizeMB.toFixed(0)}MB > 25MB). Split it into shorter segments.`,
    );
  }
  const ext = geminiAudioFormat(contentType) || "mp3";
  console.log(
    `🎙️ Transcribing ${audioBlob.size} bytes via Whisper (ext=${ext})`,
  );
  return await meetingWhisperTranscribe(audioBlob, `recording.${ext}`, keys);
}

/** Transcribes with Whisper, splitting oversized files into chunks when the format allows. */
export async function transcribeBlob(
  supabase: any,
  recordingId: string,
  audioBlob: Blob,
  contentType: string,
  keys: MediaKeys,
): Promise<string> {
  if (audioBlob.size <= WHISPER_MAX_BYTES) {
    return await whisperTranscribe(audioBlob, contentType, keys);
  }

  const chunks = await splitOversizedBlob(audioBlob, contentType);
  if (!chunks) {
    const sizeMB = (audioBlob.size / (1024 * 1024)).toFixed(0);
    throw new Error(
      `ההקלטה גדולה מדי לתמלול (${sizeMB}MB > 25MB) ובפורמט שלא ניתן לפצל בשרת (${contentType}). ` +
        `העלה גרסת MP3/WAV או פצל את הקובץ ידנית.`,
    );
  }

  console.log(
    `✂️ Split ${(audioBlob.size / 1024 / 1024).toFixed(1)}MB ${contentType} into ${chunks.length} chunks`,
  );
  const pieces: Array<string> = [];
  for (let i = 0; i < chunks.length; i++) {
    console.log(
      `🎙️ Transcribing chunk ${i + 1}/${chunks.length} (${(chunks[i].size / 1024 / 1024).toFixed(1)}MB)`,
    );
    pieces.push(await whisperTranscribe(chunks[i], contentType, keys));
    await touchProcessing(supabase, recordingId);
  }
  return pieces.join("\n\n");
}
