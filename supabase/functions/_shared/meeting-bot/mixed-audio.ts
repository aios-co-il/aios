import type { DbClient } from "../supabase-clients.ts";
import { describeFetchFailureForLog } from "../fetch-error-log.ts";
import { meetingBotMediaPath, RECORDINGS_BUCKET } from "./video-storage.ts";

export type FetchSmallMedia = (
  url: string,
  maxBytes: number,
) => Promise<{ blob: Blob | null }>;

/** Download a media artifact unless it is too big to hold in memory. */
export async function fetchMediaIfSmallEnough(
  url: string,
  maxBytes: number,
): Promise<{ blob: Blob | null; tooLarge: boolean }> {
  const res = await fetch(url);
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`media download failed (${res.status})`);
  }
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared > maxBytes) {
    await res.body?.cancel();
    return { blob: null, tooLarge: true };
  }
  const blob = await res.blob();
  if (blob.size > maxBytes) {
    return { blob: null, tooLarge: true };
  }
  return { blob, tooLarge: false };
}

/** Downloads Recall's mixed audio artifact into the recordings bucket when it fits in memory. */
export async function storeMeetingBotMixedAudio(
  admin: DbClient,
  session: { id: string; tenant_id: string },
  recordingId: string,
  audioUrl: string,
  maxBytes: number,
): Promise<boolean> {
  const { blob } = await fetchMediaIfSmallEnough(audioUrl, maxBytes);
  if (!blob) {
    return false;
  }
  const audioPath = meetingBotMediaPath(session, "mp3");
  const { error: upErr } = await admin.storage
    .from(RECORDINGS_BUCKET)
    .upload(audioPath, blob, {
      contentType: "audio/mpeg",
      upsert: true,
    });
  if (upErr) {
    console.error("[meeting-bot] audio upload failed", upErr.message);
    return false;
  }
  const { error: rowErr } = await admin
    .from("zoom_recordings")
    .update({ audio_file_path: audioPath })
    .eq("tenant_id", session.tenant_id)
    .eq("id", recordingId);
  if (rowErr) {
    console.error(
      "[meeting-bot] audio_file_path update failed",
      rowErr.message,
    );
    return false;
  }
  return true;
}

export async function loadMeetingBotMixedAudio(
  admin: DbClient,
  tenantId: string,
  audioPath: string | null | undefined,
  audioUrl: string | null,
  maxBytes: number,
): Promise<Blob | null> {
  if (audioPath) {
    const { data, error } = await admin.storage
      .from(RECORDINGS_BUCKET)
      .download(audioPath);
    if (!error && data) {
      return data;
    }
    console.error(
      "[meeting-bot] storage audio download failed",
      error?.message,
    );
  }
  if (audioUrl) {
    try {
      const { blob } = await fetchMediaIfSmallEnough(audioUrl, maxBytes);
      return blob;
    } catch (err) {
      console.error(
        "[meeting-bot] Recall audio download failed",
        describeFetchFailureForLog(err, audioUrl),
      );
      return null;
    }
  }
  return null;
}
