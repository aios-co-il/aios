// Size limits and format sniffing for recording audio.

// Single files go to ElevenLabs Scribe (diarized); the Whisper fallback has a
// ~25MB per-request ceiling and splits larger MP3/WAV files into chunks.
export const MAX_INLINE_FILE_SIZE = 150 * 1024 * 1024;

export const WHISPER_MAX_BYTES = 25 * 1024 * 1024;
// Chunk target leaves headroom under the cap (mid-frame slice points, headers).
export const CHUNK_TARGET_BYTES = 20 * 1024 * 1024;

// Map content-type -> Gemini audio format name
export function geminiAudioFormat(mime: string): string {
  const m = mime.split(";")[0].trim().toLowerCase();
  if (m.includes("mp3") || m === "audio/mpeg") {
    return "mp3";
  }
  if (m.includes("wav")) {
    return "wav";
  }
  if (m.includes("flac")) {
    return "flac";
  }
  if (m.includes("ogg")) {
    return "ogg";
  }
  if (m.includes("webm")) {
    return "webm";
  }
  // mp4/m4a/aac and video/mp4 all decode as mp4 for Gemini
  return "mp4";
}

export function looksLikeTextContent(header: Uint8Array): boolean {
  const prefix = new TextDecoder().decode(header.slice(0, 20)).trim();
  return (
    prefix.startsWith("<") || prefix.startsWith("{") || prefix.startsWith("[")
  );
}
