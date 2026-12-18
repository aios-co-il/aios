import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRecordingPlayback } from "./useRecordingUrls";
import type { FeedRecording } from "./types";

interface PlayerDialogProps {
  rec: FeedRecording;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Plays the stored recording file, as audio or video. */
export function PlayerDialog({ rec, open, onOpenChange }: PlayerDialogProps) {
  const playbackUrl = useRecordingPlayback(rec, open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{rec.meeting_topic || "הקלטה"}</DialogTitle>
        </DialogHeader>
        {playbackUrl ? (
          rec.recording_type === "audio_only" ? (
            <audio src={playbackUrl} controls autoPlay className="w-full" />
          ) : (
            <video
              src={playbackUrl}
              controls
              autoPlay
              className="w-full max-h-[70vh] rounded-md bg-black"
            />
          )
        ) : (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin ml-2" />
            טוען...
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
