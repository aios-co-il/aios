// Transcribes a finished meeting with the org's engine instead of Recall's own transcript.
import type { DbClient } from "../supabase-clients.ts";
import type { AudioEngine } from "../transcription-engines/engines.ts";
import { runTranscriptionEngine } from "../transcription-engines/run-engine.ts";
import {
  claimEngineRun,
  loadEngineRun,
  saveEngineFailure,
  saveEngineTranscript,
  saveOriginalTranscript,
} from "../transcription-engines/saved-transcripts.ts";

// The meeting's summary still has to start inside the same 400-second invocation.
const FINALIZE_ENGINE_TIMEOUT_MS = 150_000;

/**
 * The engine's transcript, saved on the recording next to Recall's; null when
 * the engine fails, so the meeting goes on with the transcript it has. One
 * attempt per meeting: finalize can run again, and each attempt costs money.
 */
export async function transcribeMeetingWithEngine(
  admin: DbClient,
  engine: AudioEngine,
  input: {
    recording: { id: string; tenant_id: string; client_id: string | null };
    audioUrl: string;
    seconds: number;
    recallTranscript: string | null;
  },
): Promise<string | null> {
  const { recording, recallTranscript } = input;
  try {
    const earlier = await loadEngineRun(admin, recording, engine);
    if (earlier) {
      if (earlier.status !== "completed" || !earlier.transcript) {
        return null;
      }
      await writeTranscript(admin, recording, earlier.transcript);
      return earlier.transcript;
    }
    if (!(await claimEngineRun(admin, recording, engine))) {
      return null;
    }
    await saveOriginalTranscript(admin, recording, recallTranscript);

    const result = await runTranscriptionEngine(admin, engine, {
      recording,
      audioUrl: input.audioUrl,
      seconds: input.seconds,
      reference: recallTranscript,
      timeoutMs: FINALIZE_ENGINE_TIMEOUT_MS,
    });
    await saveEngineTranscript(admin, recording, engine, result);
    await writeTranscript(admin, recording, result.text);
    return result.text;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(
      "[meeting-bot] engine failed, keeping the Recall transcript",
      engine,
      message,
    );
    await saveEngineFailure(admin, recording, engine, message);
    return null;
  }
}

/** Makes the engine's text the recording's transcript. */
async function writeTranscript(
  admin: DbClient,
  recording: { id: string; tenant_id: string },
  transcript: string,
): Promise<void> {
  const { error } = await admin
    .from("zoom_recordings")
    .update({ transcription: transcript, transcription_status: "completed" })
    .eq("tenant_id", recording.tenant_id)
    .eq("id", recording.id);
  if (error) {
    throw new Error(`update transcription failed: ${error.message}`);
  }
}
