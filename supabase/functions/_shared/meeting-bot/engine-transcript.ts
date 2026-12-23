// Transcribes a finished meeting with the org's engine instead of Recall's own transcript.
import type { DbClient } from "../supabase-clients.ts";
import type { AudioEngine } from "../transcription-engines/engines.ts";
import { runTranscriptionEngine } from "../transcription-engines/run-engine.ts";
import {
  saveEngineTranscript,
  saveOriginalTranscript,
} from "../transcription-engines/saved-transcripts.ts";

/**
 * The engine's transcript, saved on the recording next to Recall's; null when
 * the engine fails, so the meeting goes on with the transcript it has.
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
    const result = await runTranscriptionEngine(admin, engine, {
      recording,
      audioUrl: input.audioUrl,
      seconds: input.seconds,
      reference: recallTranscript,
    });
    await saveOriginalTranscript(admin, recording, recallTranscript);
    await saveEngineTranscript(admin, recording, engine, result);

    const { error } = await admin
      .from("zoom_recordings")
      .update({ transcription: result.text, transcription_status: "completed" })
      .eq("tenant_id", recording.tenant_id)
      .eq("id", recording.id);
    if (error) {
      throw new Error(`update transcription failed: ${error.message}`);
    }
    return result.text;
  } catch (err) {
    console.error(
      "[meeting-bot] engine failed, keeping the Recall transcript",
      engine,
      err instanceof Error ? err.message : "Unknown error",
    );
    return null;
  }
}
