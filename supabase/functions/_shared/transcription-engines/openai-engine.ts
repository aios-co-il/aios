import { resolveOpenAIKey } from "../ai.ts";
import type { DiarizedSegment } from "../openai/scribe-diarize.ts";
import { requestWhisper } from "../openai/whisper.ts";
import { placeTextOnReference } from "./align-words.ts";
import { ENGINE_MODELS } from "./engines.ts";
import type { EngineRequest } from "./scribe-engine.ts";
import type { TranscriptLine } from "./transcript-lines.ts";

// The model drops the end of long audio, so each request gets about 7 minutes.
const CHUNK_SECONDS = 7 * 60;
const MAX_AUDIO_BYTES = 120 * 1024 * 1024;
// Byte positions only estimate the time inside an MP3.
const REFERENCE_MARGIN_SECONDS = 15;

/** Transcribes Hebrew MP3 audio with OpenAI, taking times and speakers from the reference transcript. */
export async function transcribeWithOpenAI(
  request: EngineRequest & {
    seconds: number;
    reference: Array<TranscriptLine>;
  },
): Promise<{ segments: Array<DiarizedSegment>; seconds: number }> {
  const key = await resolveOpenAIKey();
  if (!key) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
  const audio = await downloadMp3(request);
  const chunkCount = Math.max(1, Math.ceil(request.seconds / CHUNK_SECONDS));
  const chunkBytes = Math.ceil(audio.size / chunkCount);
  const chunkSeconds = request.seconds / chunkCount;

  const chunks = await Promise.all(
    Array.from({ length: chunkCount }, async (_, index) => {
      const slice = audio.slice(
        index * chunkBytes,
        (index + 1) * chunkBytes,
        "audio/mpeg",
      );
      const answer = await requestWhisper(
        key,
        slice,
        "meeting.mp3",
        { model: ENGINE_MODELS.openai },
        { languages: ["he"], keywords: request.hints, signal: request.signal },
      );
      if (!answer) {
        throw new Error("OpenAI transcription failed");
      }
      const start = index * chunkSeconds;
      return placeChunk(
        answer.text?.trim() ?? "",
        request.reference,
        start,
        start + chunkSeconds,
      );
    }),
  );
  return { segments: chunks.flat(), seconds: request.seconds };
}

function placeChunk(
  text: string,
  reference: Array<TranscriptLine>,
  start: number,
  end: number,
): Array<DiarizedSegment> {
  if (!text) {
    return [];
  }
  const nearby = reference.filter(
    (line) =>
      line.at >= start - REFERENCE_MARGIN_SECONDS &&
      line.at < end + REFERENCE_MARGIN_SECONDS,
  );
  const placed = placeTextOnReference(text, nearby);
  return placed.length ? placed : [{ start, end, speaker: "unknown", text }];
}

async function downloadMp3(request: EngineRequest): Promise<Blob> {
  const response = await fetch(request.audioUrl, { signal: request.signal });
  const type = response.headers.get("content-type") ?? "";
  const bytes = Number(response.headers.get("content-length") ?? 0);
  // Only MP3 can be cut at any byte; a video must go to an engine that reads it whole.
  const isMp3 =
    /mpeg|mp3/.test(type) ||
    new URL(request.audioUrl).pathname.endsWith(".mp3");
  if (!response.ok || !isMp3 || bytes > MAX_AUDIO_BYTES) {
    await response.body?.cancel();
    throw new Error(
      response.ok
        ? "OpenAI needs an MP3 of up to 120MB for this recording"
        : `audio download answered ${response.status}`,
    );
  }
  return await response.blob();
}
