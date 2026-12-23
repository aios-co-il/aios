/** A recording's full transcript, with copy, download and re-summary. */
import { copyToClipboard } from "@/lib/copyToClipboard";
import { useMemo, useState } from "react";
import { Mic } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRegenerateRecordingSummary } from "@/hooks/useRegenerateRecordingSummary";
import { TranscriptEngines } from "./engines/TranscriptEngines";
import { TranscriptActions } from "./TranscriptActions";
import { downloadTranscript, transcriptStats } from "./transcriptText";

interface TranscriptRecording {
  id?: string;
  meeting_topic: string | null;
  start_time: string | null;
  transcription: string | null;
}

interface TranscriptViewerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recording: TranscriptRecording;
  tenantId?: string;
  /** All recording rows in the same meeting — keeps grouped Zoom files in sync. */
  recordingIds?: Array<string>;
  onSummarized?: (summaryMd: string) => void;
}

export function TranscriptViewerDialog({
  open,
  onOpenChange,
  recording,
  tenantId,
  recordingIds,
  onSummarized,
}: TranscriptViewerDialogProps) {
  // The list behind the dialog keeps its copy until it is loaded again.
  const [picked, setPicked] = useState<string | null>(null);
  const transcript = (picked ?? recording.transcription)?.trim() || "";
  const ids = recordingIds?.length
    ? recordingIds
    : recording.id
      ? [recording.id]
      : [];
  const regenerateMutation = useRegenerateRecordingSummary({
    tenantId: tenantId ?? "",
    recordingIds: ids,
    onRegenerated: onSummarized,
  });
  const canSummarize = !!tenantId && ids.length > 0 && !!transcript;
  const stats = useMemo(() => transcriptStats(transcript), [transcript]);

  const meetingDate = recording.start_time
    ? new Date(recording.start_time).toLocaleString("he-IL")
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mic className="h-5 w-5 text-primary" />
            תמלול מלא — {recording.meeting_topic || "פגישה"}
          </DialogTitle>
          <DialogDescription>
            {[
              meetingDate,
              `${stats.words.toLocaleString("he-IL")} מילים`,
              stats.speakers > 0 ? `${stats.speakers} דוברים` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </DialogDescription>
        </DialogHeader>

        <TranscriptActions
          hasTranscript={!!transcript}
          canSummarize={canSummarize}
          summarizing={regenerateMutation.isPending}
          onCopy={() => void copyToClipboard(transcript, "התמלול הועתק")}
          onDownload={() =>
            downloadTranscript(transcript, recording.meeting_topic)
          }
          onSummarize={() => regenerateMutation.mutate()}
        />
        {tenantId && recording.id && (
          <TranscriptEngines
            tenantId={tenantId}
            recordingId={recording.id}
            recordingIds={ids}
            transcript={transcript}
            onApplied={setPicked}
          />
        )}

        <div
          className="flex-1 min-h-0 overflow-y-auto rounded-lg border bg-card p-5"
          dir="rtl"
        >
          {transcript ? (
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-right">
              {transcript}
            </pre>
          ) : (
            <div className="text-sm text-muted-foreground text-center py-8">
              אין תמלול זמין להקלטה הזו.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
