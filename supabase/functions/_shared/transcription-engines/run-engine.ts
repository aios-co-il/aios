import { logAiUsage } from "../ai.ts";
import type { DbClient } from "../supabase-clients.ts";
import { formatDiarizedTranscript } from "../../transcribe-recording/diarized-transcript.ts";
import { mediaKeys } from "../org-keys/media-keys.ts";
import { type AudioEngine, ENGINE_MODELS, engineCostUsd } from "./engines.ts";
import { loadNameHints } from "./hints.ts";
import { nameSpeakers } from "./name-speakers.ts";
import { transcribeWithOpenAI } from "./openai-engine.ts";
import { transcribeWithScribe } from "./scribe-engine.ts";
import { parseTranscriptLines } from "./transcript-lines.ts";

// Leaves room inside the edge function's 400 seconds to save the result.
const ENGINE_TIMEOUT_MS = 300_000;

export interface EngineTranscript {
  text: string;
  model: string;
  seconds: number;
  costUsd: number;
}

/**
 * Transcribes a recording's audio with the chosen engine. `reference` is the
 * meeting bot's transcript, which knows who spoke when. Throws when the engine
 * fails or returns nothing, so the caller keeps the transcript it has.
 */
export async function runTranscriptionEngine(
  admin: DbClient,
  engine: AudioEngine,
  input: {
    recording: { id: string; tenant_id: string; client_id: string | null };
    audioUrl: string;
    seconds: number;
    reference: string | null;
    timeoutMs?: number;
  },
): Promise<EngineTranscript> {
  const reference = parseTranscriptLines(input.reference);
  const request = {
    audioUrl: input.audioUrl,
    hints: await loadNameHints(admin, input.recording, input.reference),
    keys: await mediaKeys(admin, input.recording.tenant_id),
    signal: AbortSignal.timeout(input.timeoutMs ?? ENGINE_TIMEOUT_MS),
  };

  let result;
  if (engine === "elevenlabs") {
    result = await transcribeWithScribe(request);
    result.segments = nameSpeakers(result.segments, reference);
  } else {
    // A recording with no length still has the reference's last line to go by.
    const seconds = input.seconds || (reference.at(-1)?.at ?? 0);
    result = await transcribeWithOpenAI({ ...request, seconds, reference });
  }

  const model = ENGINE_MODELS[engine];
  const costUsd = engineCostUsd(engine, result.seconds);
  logAiUsage({
    source: "transcriptionEngine",
    model,
    cost_usd: costUsd,
    tenant_id: input.recording.tenant_id,
    meta: {
      recording_id: input.recording.id,
      seconds: Math.round(result.seconds),
      estimated: true,
    },
  });

  if (!result.segments.length) {
    throw new Error(`${engine} returned an empty transcript`);
  }
  return {
    text: formatDiarizedTranscript(result.segments),
    model,
    seconds: result.seconds,
    costUsd,
  };
}
