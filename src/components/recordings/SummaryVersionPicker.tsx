import { Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ensureSummaryShareLink } from "./summaryShareLink";

export type SummaryVersion = "short" | "full" | "link";

interface SummaryVersionPickerProps {
  version: SummaryVersion;
  onVersionChange: (version: SummaryVersion) => void;
  hasShort: boolean;
  includeLink: boolean;
  onIncludeLinkChange: (include: boolean) => void;
  includeTranscript: boolean;
  onIncludeTranscriptChange: (include: boolean) => void;
  tenantId: string;
  recordingId: string;
}

/** Short summary, full summary or the link alone, whether to add the share link (and the transcript in it), and a copy-link button. */
export function SummaryVersionPicker({
  version,
  onVersionChange,
  hasShort,
  includeLink,
  onIncludeLinkChange,
  includeTranscript,
  onIncludeTranscriptChange,
  tenantId,
  recordingId,
}: SummaryVersionPickerProps) {
  function copyLink() {
    ensureSummaryShareLink(tenantId, recordingId, includeTranscript)
      .then((url) => navigator.clipboard.writeText(url))
      .then(() => toast.success("הקישור הועתק"))
      .catch((error) => {
        console.error("copy share link failed:", error);
        toast.error("לא הצלחנו ליצור קישור");
      });
  }

  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium">איזה סיכום לשלוח</Label>
      <RadioGroup
        value={version}
        onValueChange={(v) => onVersionChange(v as SummaryVersion)}
        className="flex gap-4"
      >
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="short" disabled={!hasShort} />
          <span>קצר{hasShort ? "" : " (אין עדיין, סכם מחדש)"}</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="full" />
          <span>מלא</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="link" />
          <span>רק קישור</span>
        </label>
      </RadioGroup>
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={includeLink || version === "link"}
            disabled={version === "link"}
            onCheckedChange={(checked) => onIncludeLinkChange(checked === true)}
          />
          <span>צרף קישור לסיכום המלא ולמשימות</span>
        </label>
        <Button type="button" variant="ghost" size="sm" onClick={copyLink}>
          <Link2 className="ml-1 h-4 w-4" />
          העתק קישור
        </Button>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={includeTranscript}
          onCheckedChange={(checked) =>
            onIncludeTranscriptChange(checked === true)
          }
        />
        <span>הצג גם את התמלול בקישור</span>
      </label>
    </div>
  );
}
