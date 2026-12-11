import { Loader2, Mic, Play, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMeetingFrame } from "../useMeetingFrame";
import { formatDuration } from "./recordingFacts";
import { TranscriptionBadge } from "./TranscriptionBadge";
import { useRecordingThumbnail } from "./useRecordingUrls";
import type { FeedRecording } from "./types";

interface RecordingThumbnailProps {
  rec: FeedRecording;
  refreshingPlay: boolean;
  onPlay: () => void;
}

/** The card's play button: thumbnail (or media icon), duration and transcription badge. */
export function RecordingThumbnail({
  rec,
  refreshingPlay,
  onPlay,
}: RecordingThumbnailProps) {
  const meetingFrameRef = useMeetingFrame(rec);
  const thumbnailUrl = useRecordingThumbnail(rec);
  const duration = formatDuration(rec.duration);
  return (
    <button
      ref={meetingFrameRef}
      type="button"
      className="relative block w-full aspect-video bg-muted focus:outline-none"
      onClick={onPlay}
      title="נגן הקלטה"
    >
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt=""
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        <div
          className={cn(
            "w-full h-full flex items-center justify-center",
            "bg-gradient-to-br from-primary/15 via-primary/5 to-muted",
          )}
        >
          {rec.recording_type === "audio_only" ? (
            <Mic className="h-10 w-10 text-primary/50" />
          ) : (
            <Video className="h-10 w-10 text-primary/50" />
          )}
        </div>
      )}
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center transition-opacity bg-black/25",
          refreshingPlay ? "opacity-100" : "opacity-0 group-hover:opacity-100",
        )}
      >
        <div className="rounded-full bg-background/90 p-3 shadow">
          {refreshingPlay ? (
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          ) : (
            <Play className="h-6 w-6 text-primary" />
          )}
        </div>
      </div>
      {duration && (
        <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 text-white text-[11px] px-1.5 py-0.5 font-medium">
          {duration}
        </span>
      )}
      <span className="absolute top-1.5 right-1.5">
        <TranscriptionBadge rec={rec} />
      </span>
    </button>
  );
}
