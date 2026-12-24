/** The transcription engines an org can choose, and what each one costs. */

/** `recall` keeps the transcript the meeting bot brings; the others transcribe the audio again. */
export const TRANSCRIPTION_ENGINES = [
  "recall",
  "elevenlabs",
  "openai",
] as const;

export type TranscriptionEngine = (typeof TRANSCRIPTION_ENGINES)[number];

/** An engine that transcribes the recording's audio itself. */
export type AudioEngine = Exclude<TranscriptionEngine, "recall">;

export const ENGINE_MODELS: Record<AudioEngine, string> = {
  elevenlabs: "scribe_v3",
  openai: "gpt-transcribe",
};

// USD per audio hour, with name hints (elevenlabs.io/pricing/api: $0.20 + $0.05
// for keyterms; OpenAI: $0.0045 a minute). Checked 2026-12-23.
const ENGINE_USD_PER_HOUR: Record<AudioEngine, number> = {
  elevenlabs: 0.25,
  openai: 0.27,
};

export const AUDIO_ENGINES = Object.keys(ENGINE_MODELS) as Array<AudioEngine>;

export function isAudioEngine(value: unknown): value is AudioEngine {
  return AUDIO_ENGINES.some((engine) => engine === value);
}

export function engineCostUsd(engine: AudioEngine, seconds: number): number {
  return +((seconds / 3600) * ENGINE_USD_PER_HOUR[engine]).toFixed(4);
}
