// When Recall gives no transcript and no usable audio, the copied video is the
// last source transcribe-recording can read (file_path).
import type { DbClient } from "../supabase-clients.ts";
import type {
  FinalizeResult,
  MeetingBotSession,
} from "../meeting-bot-finalize.ts";
import { logMeetingBotFinalize } from "../meeting-pipeline-log.ts";
import {
  AWAITING_VIDEO,
  startVideoStorage,
  withinVideoRetention,
} from "./video-storage.ts";

/**
 * Null when the video is stored and the pipeline can run. Otherwise starts the
 * copy and parks the session as done/awaiting_video, or marks it failed when
 * there is no video or Recall's media is past the retention window.
 */
export async function waitForStoredVideo(
  admin: DbClient,
  session: MeetingBotSession,
  recordingId: string,
  hasVideo: boolean,
): Promise<FinalizeResult | null> {
  const { data, error } = await admin
    .from("zoom_recordings")
    .select("file_path")
    .eq("tenant_id", session.tenant_id)
    .eq("id", recordingId)
    .maybeSingle();
  if (error) {
    throw new Error(`load file_path failed: ${error.message}`);
  }
  if (data?.file_path) {
    return null;
  }

  const endedAt = session.ended_at ?? new Date().toISOString();
  if (hasVideo && withinVideoRetention(endedAt, Date.now())) {
    const { error: waitError } = await admin
      .from("meeting_bot_sessions")
      .update({
        status: "done",
        status_detail: AWAITING_VIDEO,
        updated_at: new Date().toISOString(),
      })
      .eq("tenant_id", session.tenant_id)
      .eq("id", session.id);
    if (waitError) {
      throw new Error(`marking the video wait failed: ${waitError.message}`);
    }
    await startVideoStorage(admin, session);
    return logMeetingBotFinalize(session, recordingId, "video_wait", {
      outcome: "awaiting_video",
      detail: "transcribes from the stored video once it is copied",
    });
  }

  const { error: failError } = await admin
    .from("meeting_bot_sessions")
    .update({
      status: "failed",
      error: "no transcript from Recall and no audio available for fallback",
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", session.tenant_id)
    .eq("id", session.id);
  if (failError) {
    throw new Error(
      `recording the session failure failed: ${failError.message}`,
    );
  }
  return logMeetingBotFinalize(
    session,
    recordingId,
    "transcript",
    {
      outcome: "failed",
      detail: "no transcript and no usable audio",
    },
    "error",
  );
}
