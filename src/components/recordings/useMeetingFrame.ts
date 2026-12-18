import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTenant } from "@/contexts/TenantContext";
import type { FeedRecording } from "./card/types";
import { createSerialQueue, needsMeetingFrame } from "./meetingFrame";
import {
  storeMeetingFrame,
  type MeetingFrameJob,
} from "./meeting-frame/storeMeetingFrame";

/** Recordings already attempted this page session, so each is tried once. */
const attemptedRecordingIds = new Set<string>();
/** One capture at a time: each one streams part of a video. */
const enqueueCapture = createSerialQueue();

/**
 * Captures a frame from a recording's video the first time its card is on
 * screen, stores it as the recording's thumbnail and refreshes the feed.
 * Returns a ref callback for the element whose visibility starts the capture.
 * Failures are logged only: a missing picture must not break the card.
 */
export function useMeetingFrame(
  rec: FeedRecording,
): (node: HTMLElement | null) => void {
  const { currentTenantId } = useTenant();
  const queryClient = useQueryClient();
  const [node, setNode] = useState<HTMLElement | null>(null);
  const { mutate } = useMutation({
    mutationFn: (job: MeetingFrameJob) =>
      enqueueCapture(() => storeMeetingFrame(job)),
    onSuccess: (thumbnailPath) => {
      queryClient.invalidateQueries({ queryKey: ["recordings"] });
      queryClient.invalidateQueries({
        queryKey: ["recording-thumb", thumbnailPath],
      });
    },
    onError: (error, job) =>
      console.error("[useMeetingFrame] capture failed", job.recordingId, error),
  });
  const eligible = needsMeetingFrame(rec);
  const groupIdsKey = (rec._group ?? [rec]).map((r) => r.id).join(",");
  const job = useMemo(
    () =>
      eligible
        ? buildJob(currentTenantId, rec.id, rec.file_path, groupIdsKey)
        : null,
    [eligible, currentTenantId, rec.id, rec.file_path, groupIdsKey],
  );

  useEffect(() => {
    if (!node || !job || attemptedRecordingIds.has(job.recordingId)) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || attemptedRecordingIds.has(job.recordingId)) {
        return;
      }
      observer.disconnect();
      attemptedRecordingIds.add(job.recordingId);
      mutate(job);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, job, mutate]);

  return setNode;
}

/** The capture job for an eligible card, or null without a tenant or file. */
function buildJob(
  tenantId: string | null,
  recordingId: string,
  filePath: string | null,
  groupIdsKey: string,
): MeetingFrameJob | null {
  if (!tenantId || !filePath) {
    return null;
  }
  return {
    tenantId,
    recordingId,
    filePath,
    recordingIds: groupIdsKey.split(","),
  };
}
