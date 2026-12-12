import { toast } from "sonner";
import { openRecordingFile } from "@/lib/recordingFileUrl";

/** Opens the stored Word summary, with an error toast when signing or opening fails. */
export function openSummaryDocx(
  summaryFileUrl: string | null | undefined,
): void {
  if (!summaryFileUrl) {
    return;
  }
  openRecordingFile(summaryFileUrl).catch((err) => {
    console.error("[SummaryViewerDialog] opening the DOCX failed", err);
    toast.error("שגיאה בהורדת קובץ ה-Word");
  });
}
