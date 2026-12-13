import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OUTPUT_FORMATS } from "../../agentStepOptions";

const FORMAT_HINTS: Record<string, string> = {
  json: "הסוכן יתבקש להחזיר תשובה בפורמט JSON בלבד",
  single_value: "הסוכן יתבקש להחזיר ערך בודד ללא הסברים",
  single_reply: "הסוכן יחזיר תשובה אחת קצרה וישירה, ללא חלופות/בדיחות",
  text: "הסוכן יחזיר טקסט חופשי",
};

/** The answer format the agent is asked for, with a line explaining it. */
export function AgentOutputFormat({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (format: string) => void;
}) {
  return (
    <div className="space-y-2 border-t pt-3">
      <Label className="text-right block">פורמט תשובה צפוי</Label>
      <Select value={value || "text"} onValueChange={onChange}>
        <SelectTrigger className="text-right">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OUTPUT_FORMATS.map((f) => (
            <SelectItem key={f.value} value={f.value}>
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground text-right">
        {FORMAT_HINTS[value || "text"]}
      </p>
    </div>
  );
}
