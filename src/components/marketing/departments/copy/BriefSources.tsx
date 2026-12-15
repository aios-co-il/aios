import { FileText, Loader2, Mic, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CopyItem } from "./types";
import { Label } from "@/components/ui/label";
import type { ProjectSettingsState } from "./useProjectSettings";
import { asText } from "./copyText";
import { filesFromAttachments } from "../../copyPayload";

/** Brief sources: uploaded files and a pulled meeting recording. */
export function BriefSources({
  item,
  settings,
}: {
  item: CopyItem;
  settings: ProjectSettingsState;
}) {
  const briefFiles = filesFromAttachments(item.payload?.brief_files);
  const recordingTitle = asText(item.payload?.recording_title);
  return (
    <div>
      <Label>מקורות לבריף</Label>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => settings.fileInputRef.current?.click()}
          disabled={settings.uploading}
        >
          {settings.uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          העלאת קובץ
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => settings.setRecordingsOpen(true)}
        >
          <Mic className="h-3.5 w-3.5" />
          משיכה מהקלטות
        </Button>
        <input
          ref={settings.fileInputRef}
          type="file"
          className="hidden"
          multiple
          onChange={(event) => void settings.uploadFiles(event.target.files)}
        />
      </div>
      {briefFiles.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {briefFiles.map((file) => (
            <li
              key={file.path || file.name}
              className="flex items-center gap-1.5"
            >
              <FileText className="h-3 w-3" />
              {file.name}
            </li>
          ))}
        </ul>
      )}
      {recordingTitle && (
        <div className="mt-2 text-xs text-muted-foreground">
          הקלטה: {recordingTitle}
        </div>
      )}
    </div>
  );
}
