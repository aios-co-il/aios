import type { DbClient } from "../supabase-clients.ts";
import type { AudioEngine } from "./engines.ts";
import type { EngineTranscript } from "./run-engine.ts";

// Past the engine's own time limit: a run this old died with its isolate.
const STALE_RUN_MS = 10 * 60 * 1000;

interface RecordingKey {
  id: string;
  tenant_id: string;
}

/** One engine's row for the recording, or null when that engine never ran on it. */
export async function loadEngineRun(
  admin: DbClient,
  recording: RecordingKey,
  engine: AudioEngine | "original",
): Promise<{ status: string; transcript: string | null } | null> {
  const { data, error } = await admin
    .from("recording_transcripts")
    .select("status, transcript")
    .eq("tenant_id", recording.tenant_id)
    .eq("recording_id", recording.id)
    .eq("engine", engine)
    .maybeSingle();
  if (error) {
    throw new Error(`load engine run failed: ${error.message}`);
  }
  return data;
}

/** Keeps the transcript the recording had before the first engine ran; later calls change nothing. */
export async function saveOriginalTranscript(
  admin: DbClient,
  recording: RecordingKey,
  transcript: string | null,
): Promise<void> {
  if (!transcript?.trim()) {
    return;
  }
  const { error } = await admin.from("recording_transcripts").upsert(
    {
      tenant_id: recording.tenant_id,
      recording_id: recording.id,
      engine: "original",
      transcript,
    },
    { onConflict: "tenant_id,recording_id,engine", ignoreDuplicates: true },
  );
  if (error) {
    throw new Error(`save original transcript failed: ${error.message}`);
  }
}

/** Marks the engine as running for this recording; false when it already is. */
export async function claimEngineRun(
  admin: DbClient,
  recording: RecordingKey,
  engine: AudioEngine,
): Promise<boolean> {
  const { data: created, error } = await admin
    .from("recording_transcripts")
    .upsert(
      {
        tenant_id: recording.tenant_id,
        recording_id: recording.id,
        engine,
        status: "processing",
      },
      { onConflict: "tenant_id,recording_id,engine", ignoreDuplicates: true },
    )
    .select("id");
  if (error) {
    throw new Error(`claim engine run failed: ${error.message}`);
  }
  if (created.length) {
    return true;
  }

  const staleBefore = new Date(Date.now() - STALE_RUN_MS).toISOString();
  const { data: restarted, error: restartError } = await admin
    .from("recording_transcripts")
    .update({ status: "processing", error: null })
    .eq("tenant_id", recording.tenant_id)
    .eq("recording_id", recording.id)
    .eq("engine", engine)
    .or(`status.neq.processing,updated_at.lt.${staleBefore}`)
    .select("id");
  if (restartError) {
    throw new Error(`claim engine run failed: ${restartError.message}`);
  }
  return restarted.length > 0;
}

export async function saveEngineTranscript(
  admin: DbClient,
  recording: RecordingKey,
  engine: AudioEngine,
  result: EngineTranscript,
): Promise<void> {
  const { error } = await admin.from("recording_transcripts").upsert(
    {
      tenant_id: recording.tenant_id,
      recording_id: recording.id,
      engine,
      status: "completed",
      model: result.model,
      transcript: result.text,
      audio_seconds: Math.round(result.seconds),
      cost_usd: result.costUsd,
      error: null,
    },
    { onConflict: "tenant_id,recording_id,engine" },
  );
  if (error) {
    throw new Error(`save engine transcript failed: ${error.message}`);
  }
}

/** Marks the run failed; a transcript from an earlier run stays. */
export async function saveEngineFailure(
  admin: DbClient,
  recording: RecordingKey,
  engine: AudioEngine,
  message: string,
): Promise<void> {
  const { error } = await admin
    .from("recording_transcripts")
    .update({ status: "failed", error: message })
    .eq("tenant_id", recording.tenant_id)
    .eq("recording_id", recording.id)
    .eq("engine", engine);
  if (error) {
    console.error("[transcription-engine] failure not saved", error.message);
  }
}
