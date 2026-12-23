import {
  type AudioEngine,
  type TranscriptionEngine,
} from "../../../../../supabase/functions/_shared/transcription-engines/engines.ts";

export const AUDIO_ENGINES: Array<AudioEngine> = ["elevenlabs", "openai"];

export const ENGINE_LABELS: Record<TranscriptionEngine, string> = {
  recall: "רגיל (בוט הפגישה)",
  elevenlabs: "ElevenLabs",
  openai: "OpenAI",
};

/** The cost of a run in dollars, or nothing while it is unknown. */
export function costLabel(costUsd: number | null): string {
  return costUsd === null ? "" : `$${costUsd.toFixed(2)}`;
}
