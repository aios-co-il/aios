import type { DbClient } from "../supabase-clients.ts";
import type { MeetingBotSession } from "../meeting-bot-finalize.ts";
import { startVideoStorage } from "./video-storage.ts";
import { waitForRecordingFilePath } from "./wait-file-path.ts";

/** Queue Recall's video copy once the session owns a recording row. */
export function queueMeetingBotVideoCopy(
  admin: DbClient,
  session: Pick<MeetingBotSession, "id" | "tenant_id">,
  videoUrl: string | null,
): Promise<void> {
  if (!videoUrl) {
    return Promise.resolve();
  }
  return startVideoStorage(admin, session);
}

/** Wait for Storage before summarization when Recall handed a video URL. */
export function waitForMeetingBotVideoCopy(
  admin: DbClient,
  tenantId: string,
  recordingId: string,
  videoUrl: string | null,
): Promise<string | null> {
  if (!videoUrl) {
    return Promise.resolve(null);
  }
  return waitForRecordingFilePath(admin, tenantId, recordingId);
}

export async function maybeWaitForMeetingBotVideoCopy(
  admin: DbClient,
  tenantId: string,
  recordingId: string,
  opts: {
    transcription: string | null;
    videoUrl: string | null;
    fallbackDone: boolean;
    preferScribeRetranscribe: boolean;
    audioUrl: string | null;
  },
): Promise<void> {
  if (
    opts.transcription ||
    !opts.videoUrl ||
    opts.fallbackDone ||
    (opts.audioUrl && opts.preferScribeRetranscribe)
  ) {
    return;
  }
  await waitForMeetingBotVideoCopy(admin, tenantId, recordingId, opts.videoUrl);
}
