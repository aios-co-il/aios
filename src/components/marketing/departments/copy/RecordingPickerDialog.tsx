import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProjectSettingsState } from "./useProjectSettings";
import type { RecordingRow } from "./types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { recordingHasText } from "./copyText";

/** Dialog that pulls a meeting recording's summary into the brief. */
export function RecordingPickerDialog({
  settings,
}: {
  settings: ProjectSettingsState;
}) {
  return (
    <Dialog
      open={settings.recordingsOpen}
      onOpenChange={settings.setRecordingsOpen}
    >
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle>בחירת הקלטה / סיכום פגישה</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[420px]">
          <div className="space-y-1 py-2">
            {settings.recordings.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                אין הקלטות עם תמלול ללקוח הזה
              </p>
            ) : (
              settings.recordings.map((recording) => (
                <button
                  key={recording.id}
                  className="w-full rounded-lg border px-3 py-2 text-right hover:bg-muted/60 disabled:opacity-50"
                  disabled={!recordingHasText(recording)}
                  onClick={() => void settings.attachRecording(recording)}
                >
                  <div className="text-sm font-medium">
                    {recording.meeting_topic || "פגישה"}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {recordingDetails(recording)}
                  </div>
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

/** Short line with the recording's time and what text it has. */
function recordingDetails(recording: RecordingRow): string {
  const time = recording.start_time
    ? new Date(recording.start_time).toLocaleString("he-IL")
    : "";
  const text =
    recording.summary_md || recording.notes
      ? " · יש סיכום"
      : recording.transcription
        ? " · יש תמלול"
        : " · אין טקסט";
  return `${time}${text}`;
}
