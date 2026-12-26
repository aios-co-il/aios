import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  extractRecallDownloads,
  retrieveRecallBot,
} from "../_shared/recall.ts";

export interface EngineRecording {
  id: string;
  tenant_id: string;
  source: string;
  meeting_id: string;
  client_id: string | null;
  audio_file_path: string | null;
  audio_file_paths: Array<string> | null;
  duration: number | null;
  file_path: string | null;
  transcription: string | null;
}

const SIGNED_URL_SECONDS = 60 * 60;

/**
 * A temporary https address of the recording's audio: our stored audio, else the
 * meeting bot's mixed audio (Recall keeps it about a week), else the stored
 * file, which can be a video. Null when no single file holds the meeting.
 */
export async function recordingAudioUrl(
  admin: DbClient,
  recording: EngineRecording,
): Promise<string | null> {
  // An extension recording's parts are separate files; one of them is not the meeting.
  if (recording.audio_file_paths?.length) {
    return null;
  }
  if (recording.audio_file_path) {
    return await signedRecordingUrl(admin, recording.audio_file_path);
  }
  if (recording.source === "meeting_bot") {
    const url = await recallAudioUrl(recording.meeting_id);
    if (url) {
      return url;
    }
  }
  return recording.file_path
    ? await signedRecordingUrl(admin, recording.file_path)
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

/** A temporary https address of a file in the private recordings bucket. */
export async function signedRecordingUrl(
  admin: DbClient,
  path: string,
): Promise<string> {
  const { data, error } = await admin.storage
    .from("recordings")
    .createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) {
    throw new Error(`signed audio url failed: ${error.message}`);
  }
  return data.signedUrl;
}
