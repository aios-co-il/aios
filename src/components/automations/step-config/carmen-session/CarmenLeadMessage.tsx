import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { LeadMessage } from "./leadMessages";

const MAX_LENGTH = 1000;

interface CarmenLeadMessageProps extends LeadMessage {
  value: string;
  onChange: (text: string) => void;
}

/** One message the sales agent sends a lead by itself; an empty text switches it off. */
export function CarmenLeadMessage({
  setting,
  label,
  placeholder,
  hint,
  value,
  onChange,
}: CarmenLeadMessageProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={setting} className="text-right block font-semibold">
        {label}
      </Label>
      <Textarea
        id={setting}
        value={value}
        maxLength={MAX_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="text-right min-h-[90px]"
        dir="rtl"
      />
      <p className="text-xs text-muted-foreground text-right">{hint}</p>
    </div>
  );
}
