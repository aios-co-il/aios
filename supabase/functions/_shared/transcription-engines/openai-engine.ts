import { resolveOpenAIKey } from "../ai.ts";
import type { DiarizedSegment } from "../openai/scribe-diarize.ts";
import { requestWhisper } from "../openai/whisper.ts";
import { placeTextOnReference } from "./align-words.ts";
import { ENGINE_MODELS } from "./engines.ts";
import { type Mp3Info, readMp3Info, readMp3Part } from "./mp3-parts.ts";
import type { EngineRequest } from "./scribe-engine.ts";
import type { TranscriptLine } from "./transcript-lines.ts";

// The model can drop the end of long audio, so each request gets about 7 minutes.
const PART_SECONDS = 7 * 60;
// Parts held in memory at once; an edge function has 256MB.
const PARALLEL_PARTS = 4;
// Byte positions only estimate the time inside an MP3.
const REFERENCE_MARGIN_SECONDS = 15;

type OpenAIRequest = EngineRequest & {
  seconds: number;
  reference: Array<TranscriptLine>;
};

/** Transcribes Hebrew MP3 audio with OpenAI, taking times and speakers from the reference transcript. */
export async function transcribeWithOpenAI(
  request: OpenAIRequest,
): Promise<{ segments: Array<DiarizedSegment>; seconds: number }> {
  const key = await requireOpenAIKey();
  const mp3 = await readMp3Info(request.audioUrl, request.signal);
  const seconds = request.seconds || mp3.estimatedSeconds;
  const partCount = Math.max(1, Math.ceil(seconds / PART_SECONDS));

  const parts = new Array<Array<DiarizedSegment>>(partCount);
  let next = 0;
  async function transcribeNextParts(): Promise<void> {
    while (next < partCount) {
      const index = next++;
      parts[index] = await transcribePart(key, request, mp3, {
        index,
        partCount,
        seconds: seconds / partCount,
      });
    }
  }
  await Promise.all(
    Array.from({ length: PARALLEL_PARTS }, transcribeNextParts),
  );
  return { segments: parts.flat(), seconds };
}

async function requireOpenAIKey(): Promise<string> {
  const key = await resolveOpenAIKey();
  if (!key) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
  return key;
}

async function transcribePart(
  key: string,
  request: OpenAIRequest,
  mp3: Mp3Info,
  part: { index: number; partCount: number; seconds: number },
): Promise<Array<DiarizedSegment>> {
  const audio = await readMp3Part(request.audioUrl, mp3, part, request.signal);
  const answer = await requestWhisper(
    key,
    audio,
    "meeting.mp3",
    { model: ENGINE_MODELS.openai },
    {
      languages: ["he"],
      keywords: request.hints,
      signal: request.signal,
    },
  );
  if (!answer) {
    throw new Error("OpenAI transcription failed");
  }
  const start = part.index * part.seconds;
  return placePart(
    answer.text?.trim() ?? "",
    request.reference,
    start,
    start + part.seconds,
  );
}

function placePart(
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
