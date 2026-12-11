import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  presignedUrlStillValid,
  recordingNeedsRecallRefresh,
} from "@/lib/recordingPlayback";
import {
  beginExternalOpen,
  cancelExternalOpen,
  finishExternalOpen,
  resolveExternalRecordingUrl,
} from "@/lib/refreshRecordingPlayback";
import type { FeedRecording } from "./types";

/**
 * Plays a stored file in the player dialog; otherwise opens the external
 * recording, refreshing an expired meeting-bot link first.
 */
export function usePlayRecording(rec: FeedRecording) {
  const { toast } = useToast();
  const [playOpen, setPlayOpen] = useState(false);
  const [refreshingPlay, setRefreshingPlay] = useState(false);

  async function handlePlayClick() {
    if (rec.file_path) {
      setPlayOpen(true);
      return;
    }
    if (!recordingNeedsRecallRefresh(rec)) {
      if (rec.recording_url) {
        window.open(rec.recording_url, "_blank");
      }
      return;
    }
    if (refreshingPlay) {
      return;
    }
    if (rec.recording_url && presignedUrlStillValid(rec.recording_url)) {
      finishExternalOpen(rec.recording_url, null);
      return;
    }
    const pending = beginExternalOpen();
    setRefreshingPlay(true);
    try {
      const url = await resolveExternalRecordingUrl(rec);
      if (!url) {
        throw new Error("אין קובץ זמין להפעלה");
      }
      finishExternalOpen(url, pending);
    } catch (error) {
      cancelExternalOpen(pending);
      toast({
        title: "לא ניתן לנגן את ההקלטה",
        description:
          error instanceof Error
            ? error.message
            : "לא הצלחנו לחדש את קישור ההקלטה. נסה שוב.",
        variant: "destructive",
      });
    } finally {
      setRefreshingPlay(false);
    }
  }

  return { playOpen, setPlayOpen, refreshingPlay, handlePlayClick };
}
