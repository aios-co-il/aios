import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SEND_GAPS, type SendGap } from "./sendGaps";

const FIELD_ID = "broadcast-send-gap";

/** The random wait between two WhatsApp messages of the mailing. */
export function WizardSendGap({
  gap,
  onChange,
}: {
  gap: SendGap;
  onChange: (gap: SendGap) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={FIELD_ID}>השהיה בין הודעות</Label>
      <Select
        value={String(SEND_GAPS.indexOf(gap))}
        onValueChange={(index) => onChange(SEND_GAPS[Number(index)])}
      >
        <SelectTrigger id={FIELD_ID}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="bg-background z-[100]">
          {SEND_GAPS.map((option, index) => (
            <SelectItem key={option.throttle_min_seconds} value={String(index)}>
              {`בין ${option.throttle_min_seconds} ל-${option.throttle_max_seconds} שניות`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        ההשהיה משתנה באקראי בטווח הזה כדי להימנע מחסימה.
      </p>
    </div>
  );
}
