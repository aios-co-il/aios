import { FileText, Mic, Share2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hasSummary } from "./recordingFacts";
import type { FeedRecording, RecordingCardProps } from "./types";

type SummaryActionsProps = Pick<
  RecordingCardProps,
  "onOpenTranscript" | "onOpenSummary" | "onCreateSummary" | "onShare"
> & { rec: FeedRecording };

/** Transcript, summary (or "summarize") and share buttons. */
export function SummaryActions({
  rec,
  onOpenTranscript,
  onOpenSummary,
  onCreateSummary,
  onShare,
}: SummaryActionsProps) {
  const summarized = hasSummary(rec);
  return (
    <div className="flex gap-1">
      {rec.transcription && (
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2"
          onClick={() => onOpenTranscript(rec)}
        >
          <Mic className="h-3.5 w-3.5 ml-1" />
          תמלול
        </Button>
      )}
      {summarized ? (
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-green-600"
          onClick={() => onOpenSummary(rec)}
        >
          <FileText className="h-3.5 w-3.5 ml-1" />
          סיכום
        </Button>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-primary"
          onClick={() => onCreateSummary(rec)}
        >
          <Sparkles className="h-3.5 w-3.5 ml-1" />
          סכם
        </Button>
      )}
      {summarized && (
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2"
          onClick={() => onShare(rec)}
        >
          <Share2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
