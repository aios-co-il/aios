// Transcribes a recording again with a chosen engine, next to the transcript it
// already has: the result goes to recording_transcripts, and the recording's own
// transcript changes only when someone picks the new one.
import { serviceClient, type DbClient } from "../_shared/supabase-clients.ts";
import {
  type EngineRecording,
  recordingAudioUrl,
} from "../_shared/transcription-engines/audio-source.ts";
import type { AudioEngine } from "../_shared/transcription-engines/engines.ts";
import { runTranscriptionEngine } from "../_shared/transcription-engines/run-engine.ts";
import {
  claimEngineRun,
  saveEngineFailure,
  saveEngineTranscript,
  saveOriginalTranscript,
} from "../_shared/transcription-engines/saved-transcripts.ts";
import { json } from "./respond.ts";

/** Starts the engine in the background and answers 202; 409 while it is already running. */
export async function respondWithEngine(
  recording: EngineRecording & { duration: number | null },
  engine: AudioEngine,
): Promise<Response> {
  const admin = serviceClient();
  await saveOriginalTranscript(admin, recording, recording.transcription);
  if (!(await claimEngineRun(admin, recording, engine))) {
    return json({ error: "already_running" }, 409);
  }

  const run = transcribeAgain(admin, recording, engine);
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
    EdgeRuntime.waitUntil(run);
  } else {
    await run;
  }
  return json({ started: true, engine }, 202);
}

async function transcribeAgain(
  admin: DbClient,
  recording: EngineRecording & { duration: number | null },
  engine: AudioEngine,
): Promise<void> {
  try {
    const audioUrl = await recordingAudioUrl(admin, recording);
    if (!audioUrl) {
      throw new Error("No audio is left for this recording");
    }
    const { data: original, error } = await admin
      .from("recording_transcripts")
      .select("transcript")
      .eq("tenant_id", recording.tenant_id)
      .eq("recording_id", recording.id)
      .eq("engine", "original")
      .maybeSingle();
    if (error) {
      throw new Error(`load original transcript failed: ${error.message}`);
    }
    const result = await runTranscriptionEngine(admin, engine, {
      recording,
      audioUrl,
      seconds: (recording.duration ?? 0) * 60,
      reference: original?.transcript ?? null,
    });
    await saveEngineTranscript(admin, recording, engine, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[transcribe-recording] engine run failed", engine, message);
    await saveEngineFailure(admin, recording, engine, message);
  }
}
