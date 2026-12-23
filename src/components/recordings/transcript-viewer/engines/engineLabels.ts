import type { TranscriptionEngine } from "../../../../../supabase/functions/_shared/transcription-engines/engines.ts";

export const ENGINE_LABELS: Record<TranscriptionEngine, string> = {
  recall: "רגיל (בוט הפגישה)",
  elevenlabs: "ElevenLabs",
  openai: "OpenAI",
};

/** The cost of a run in dollars, or nothing while it is unknown. */
export function costLabel(costUsd: number | null): string {
  return costUsd === null ? "" : `$${costUsd.toFixed(2)}`;
}

/** Why a run has no transcript, from recording_transcripts.error. */
export function failureLabel(error: string | null): string {
  if (error === "no_audio") {
    return "אין קובץ שמע אחד לפגישה";
  }
  if (error === "needs_mp3") {
    return "נשאר רק וידאו, והמנוע הזה צריך שמע";
  }
  return "התמלול נכשל";
}
