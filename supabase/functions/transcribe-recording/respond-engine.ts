// Transcribes a recording again with a chosen engine, next to the transcript it
// already has: the result goes to recording_transcripts, and the recording's own
// transcript changes only when someone picks the new one.
import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import {
  AUDIO_ENGINES,
  type AudioEngine,
} from "../_shared/transcription-engines/engines.ts";
import { runTranscriptionEngine } from "../_shared/transcription-engines/run-engine.ts";
import {
  claimEngineRun,
  loadEngineRun,
  saveEngineFailure,
  saveEngineTranscript,
  saveOriginalTranscript,
} from "../_shared/transcription-engines/saved-transcripts.ts";
import { type EngineRecording, recordingAudioUrl } from "./engine-audio.ts";
import { json } from "./respond.ts";

/** Starts the engine in the background and answers 202; 409 while it is already running. */
export async function respondWithEngine(
  recording: EngineRecording,
  engine: AudioEngine,
  admin: DbClient = serviceClient(),
): Promise<Response> {
  await keepOriginal(admin, recording);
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

/** Saves the meeting's transcript as the original, unless an engine wrote it. */
async function keepOriginal(
  admin: DbClient,
  recording: EngineRecording,
): Promise<void> {
  const transcript =
    recording.transcription ?? (await siblingTranscript(admin, recording));
  const runs = await Promise.all(
    AUDIO_ENGINES.map((engine) => loadEngineRun(admin, recording, engine)),
  );
  if (!runs.some((run) => run?.transcript === transcript)) {
    await saveOriginalTranscript(admin, recording, transcript);
  }
}

/** The transcript of another file of the same meeting: Zoom saves its video and audio as separate rows. */
async function siblingTranscript(
  admin: DbClient,
  recording: EngineRecording,
): Promise<string | null> {
  const { data, error } = await admin
    .from("zoom_recordings")
    .select("transcription")
    .eq("tenant_id", recording.tenant_id)
    .eq("meeting_id", recording.meeting_id)
    .not("transcription", "is", null)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`load meeting transcript failed: ${error.message}`);
  }
  return data?.transcription ?? null;
}

async function transcribeAgain(
  admin: DbClient,
  recording: EngineRecording,
  engine: AudioEngine,
): Promise<void> {
  try {
    const audioUrl = await recordingAudioUrl(admin, recording);
    if (!audioUrl) {
      throw new Error("no_audio");
    }
    const original = await loadEngineRun(admin, recording, "original");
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
