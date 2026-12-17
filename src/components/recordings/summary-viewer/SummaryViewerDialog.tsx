import { useState } from "react";
import { FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ShareSummaryDialog,
  type ShareableRecording,
} from "../ShareSummaryDialog";
import { SummaryActions } from "./SummaryActions";
import { SummaryContent } from "./SummaryContent";
import { openSummaryDocx } from "./summaryDocx";
import { useOptionalTenant } from "@/contexts/TenantContext";
import { useSummaryEditor } from "./useSummaryEditor";

interface SummaryViewerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recording: ShareableRecording;
  tenantId: string;
  /** All recording rows in the same meeting — keeps grouped Zoom files in sync. */
  recordingIds?: Array<string>;
  onSaved?: (summaryMd: string) => void;
}

/** A meeting's summary: read, edit, regenerate, share with the client or download as Word. */
export function SummaryViewerDialog(props: SummaryViewerDialogProps) {
  const { open, onOpenChange, recording, tenantId } = props;
  const tenantSlug = useOptionalTenant()?.currentTenantSlug ?? null;
  const [shareOpen, setShareOpen] = useState(false);
  const editor = useSummaryEditor(props);
  function downloadDocx() {
    openSummaryDocx(recording.summary_file_url);
  }
  const hasDocx = Boolean(recording.summary_file_url);

  const meetingName = recording.meeting_topic || "פגישה";
  const meetingDate = recording.start_time
    ? new Date(recording.start_time).toLocaleDateString("he-IL")
    : "";
  const displayRecording = {
    ...recording,
    summary_md: editor.summaryMd || null,
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[88vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              סיכום פגישה — {meetingName}
            </DialogTitle>
            {meetingDate && (
              <DialogDescription>{meetingDate}</DialogDescription>
            )}
          </DialogHeader>

          <SummaryActions
            editor={editor}
            hasDocx={hasDocx}
            onShare={() => setShareOpen(true)}
            onDownload={downloadDocx}
          />

          <SummaryContent
            editor={editor}
            recordingId={recording.id}
            tenantSlug={tenantSlug}
            hasDocx={hasDocx}
            onDownload={downloadDocx}
          />
        </DialogContent>
      </Dialog>

      {shareOpen && (
        <ShareSummaryDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          recording={displayRecording}
          tenantId={tenantId}
        />
      )}
    </>
  );
}
