import { supabase } from "@/integrations/supabase/client";
import { captureVideoFrame } from "../captureVideoFrame";
import { meetingFramePath } from "../meetingFrame";

const SIGNED_URL_SECONDS = 600;

/** One capture: the card's tenant, recording and the grouped siblings sharing its card. */
export interface MeetingFrameJob {
  tenantId: string;
  recordingId: string;
  filePath: string;
  /** The recording and its grouped siblings, which share one card. */
  recordingIds: Array<string>;
}

/** Captures, uploads and links a frame; resolves with its Storage path. */
export async function storeMeetingFrame(job: MeetingFrameJob): Promise<string> {
  const videoUrl = await getSignedVideoUrl(job.filePath);
  const frame = await captureVideoFrame(videoUrl);
  const thumbnailPath = meetingFramePath(job.tenantId, job.recordingId);
  await uploadFrame(thumbnailPath, frame);
  await linkThumbnail(job.tenantId, job.recordingIds, thumbnailPath);
  return thumbnailPath;
}

/** A short-lived signed URL for the private recording file. */
async function getSignedVideoUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("recordings")
    .createSignedUrl(filePath, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) {
    throw error ?? new Error(`No signed URL for ${filePath}`);
  }
  return data.signedUrl;
}

/**
 * Uploads the JPEG. The bucket has no UPDATE policy, so an upsert would be
 * refused; a frame left by an earlier attempt is reused as is instead.
 */
async function uploadFrame(path: string, frame: Blob): Promise<void> {
  const { error } = await supabase.storage
    .from("recordings")
    .upload(path, frame, { contentType: "image/jpeg", upsert: false });
  if (error && !isAlreadyExists(error)) {
    throw error;
  }
}

/** Storage's "object already exists" refusal, returned as status 409. */
function isAlreadyExists(error: Error): boolean {
  return (
    ("statusCode" in error && error.statusCode === "409") ||
    /already exists/i.test(error.message)
  );
}

/** Points every recording the card represents at the captured frame. */
async function linkThumbnail(
  tenantId: string,
  recordingIds: Array<string>,
  thumbnailPath: string,
): Promise<void> {
  const { error } = await supabase
    .from("zoom_recordings")
    .update({ thumbnail_path: thumbnailPath })
    .eq("tenant_id", tenantId)
    .in("id", recordingIds);
  if (error) {
    throw error;
  }
}
