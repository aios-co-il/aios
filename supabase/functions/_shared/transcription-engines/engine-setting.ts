import type { DbClient } from "../supabase-clients.ts";
import { isAudioEngine, type TranscriptionEngine } from "./engines.ts";

/** The engine the org chose for new meetings; `recall` when it chose none or the read fails. */
export async function loadTranscriptionEngine(
  admin: DbClient,
  tenantId: string,
): Promise<TranscriptionEngine> {
  const { data, error } = await admin
    .from("tenant_transcription_settings")
    .select("engine")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    console.error(
      "[transcription-engine] setting failed to load, using Recall",
      error.message,
    );
  }
  return isAudioEngine(data?.engine) ? data.engine : "recall";
}
