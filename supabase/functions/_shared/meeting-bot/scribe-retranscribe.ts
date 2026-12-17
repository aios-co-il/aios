// Optional Scribe re-transcription for meeting-bot audio instead of Recall's transcript.
import { aiDiarizeTranscribe } from "../ai.ts";
import type { DbClient } from "../supabase-clients.ts";
import { formatDiarizedTranscript } from "../../transcribe-recording/diarized-transcript.ts";
import {
  loadMeetingBotMixedAudio,
  storeMeetingBotMixedAudio,
} from "./mixed-audio.ts";
import { meetingBotMediaPath } from "./video-storage.ts";

export const MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV =
  "MEETING_BOT_RETRANSCRIBE_SCRIBE";

/** True when `MEETING_BOT_RETRANSCRIBE_SCRIBE` is `true` or `1`. */
export function meetingBotRetranscribeScribeEnabled(): boolean {
  const raw = Deno.env.get(MEETING_BOT_RETRANSCRIBE_SCRIBE_ENV);
  return raw === "true" || raw === "1";
}

export type MeetingBotTranscriptVia = "scribe" | "recall";

/** Scribe + diarization; Recall text is only a fallback when Scribe fails. */
export async function transcribeMeetingBotWithScribe(
  audio: Blob,
  recallFallback: string | null,
): Promise<{ text: string | null; via: MeetingBotTranscriptVia | null }> {
  const segments = await aiDiarizeTranscribe(audio, {
    filename: "meeting.mp3",
  });
  if (segments?.length) {
    return {
      text: formatDiarizedTranscript(segments),
      via: "scribe",
    };
  }
  const recall = recallFallback?.trim() || null;
  if (recall) {
    console.warn(
      "[meeting-bot] Scribe re-transcribe failed or unavailable — Recall transcript",
    );
    return { text: recall, via: "recall" };
  }
  return { text: null, via: null };
}

/** Re-transcribes with Scribe when enabled and writes the result on the recording row. */
export async function refreshMeetingBotTranscriptionFromScribe(
  admin: DbClient,
  session: { id: string; tenant_id: string },
  recordingId: string,
  recallTranscription: string | null,
  audioUrl: string | null,
  maxBytes: number,
): Promise<string | null> {
  if (!meetingBotRetranscribeScribeEnabled()) {
    return null;
  }
  const { data: audioRow } = await admin
    .from("zoom_recordings")
    .select("audio_file_path")
    .eq("tenant_id", session.tenant_id)
    .eq("id", recordingId)
    .maybeSingle();
  let audioPath = (audioRow?.audio_file_path as string | null) ?? null;
  if (
    audioUrl &&
    !audioPath &&
    (await storeMeetingBotMixedAudio(
      admin,
      session,
      recordingId,
      audioUrl,
      maxBytes,
    ))
  ) {
    audioPath = meetingBotMediaPath(session, "mp3");
  }
  const audioBlob = await loadMeetingBotMixedAudio(
    admin,
    session.tenant_id,
    audioPath,
    audioUrl,
    maxBytes,
  );
  const text = audioBlob
    ? (await transcribeMeetingBotWithScribe(audioBlob, recallTranscription))
        .text
    : recallTranscription;
  if (!text?.trim()) {
    return null;
  }
  const { error } = await admin
    .from("zoom_recordings")
    .update({
      transcription: text,
      transcription_status: "completed",
    })
    .eq("tenant_id", session.tenant_id)
    .eq("id", recordingId);
  if (error) {
    throw new Error(`update transcription failed: ${error.message}`);
  }
  return text;
}
