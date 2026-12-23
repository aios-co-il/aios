import type { DbClient } from "../supabase-clients.ts";
import { extractRecallDownloads, retrieveRecallBot } from "../recall.ts";

export interface EngineRecording {
  id: string;
  tenant_id: string;
  source: string;
  meeting_id: string;
  client_id: string | null;
  audio_file_path: string | null;
  file_path: string | null;
  transcription: string | null;
}

const SIGNED_URL_SECONDS = 60 * 60;

/**
 * A temporary https address of the recording's audio: our stored audio, else the
 * meeting bot's mixed audio (Recall keeps it about a week), else the stored
 * file, which can be a video. Null when none is left.
 */
export async function recordingAudioUrl(
  admin: DbClient,
  recording: EngineRecording,
): Promise<string | null> {
  if (recording.audio_file_path) {
    return await signedUrl(admin, recording.audio_file_path);
  }
  if (recording.source === "meeting_bot") {
    const url = await recallAudioUrl(recording.meeting_id);
    if (url) {
      return url;
    }
  }
  return recording.file_path
    ? await signedUrl(admin, recording.file_path)
    : null;
}

async function recallAudioUrl(botId: string): Promise<string | null> {
  try {
    return extractRecallDownloads(await retrieveRecallBot(botId)).audioUrl;
  } catch (err) {
    // Recall deletes old media; the stored file is the next choice.
    console.warn(
      "[transcription-engine] Recall audio unavailable",
      err instanceof Error ? err.name : "Error",
    );
    return null;
  }
}

async function signedUrl(admin: DbClient, path: string): Promise<string> {
  const { data, error } = await admin.storage
    .from("recordings")
    .createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) {
    throw new Error(`signed audio url failed: ${error.message}`);
  }
  return data.signedUrl;
}
