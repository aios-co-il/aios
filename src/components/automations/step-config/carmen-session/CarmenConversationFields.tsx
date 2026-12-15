import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CarmenFieldProps } from "./types";

/** The words that open a session, shown comma separated. */
function keywordsText(configuration: CarmenFieldProps["configuration"]) {
  return Array.isArray(configuration?.trigger_keywords) &&
    configuration.trigger_keywords.length
    ? configuration.trigger_keywords.join(", ")
    : configuration?.trigger_keyword || "כרמן";
}

/** Trigger words and this automation's extra instructions for Carmen. */
export function CarmenConversationFields({
  configuration,
  onConfigChange,
}: CarmenFieldProps) {
  return (
    <>
      <div className="space-y-2">
        <Label className="text-right block font-semibold">מילות הפעלה</Label>
        <Input
          value={keywordsText(configuration)}
          onChange={(e) => {
            const list = e.target.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            onConfigChange("trigger_keywords", list);
            onConfigChange("trigger_keyword", list[0] || ""); // keep legacy field in sync
          }}
          placeholder="כרמן, קרמן"
          className="text-right"
          dir="rtl"
        />
        <p className="text-xs text-muted-foreground text-right">
          כשהודעה מכילה אחת מהמילים האלה — הסוכן יפעל. אפשר כמה מילים מופרדות
          בפסיק (למשל: כרמן, קרמן).
        </p>
      </div>

      <div className="space-y-2">
        <Label className="text-right block font-semibold">
          הנחיות לשיחות של האוטומציה הזו
        </Label>
        <Textarea
          value={configuration?.carmen_instructions || ""}
          onChange={(e) =>
            onConfigChange("carmen_instructions", e.target.value.slice(0, 2000))
          }
          placeholder="למשל: בטלפון הזה עני לי רק על לידים ודוחות, בקצרה, ואל תבצעי פעולות בלי אישור."
          className="text-right min-h-[90px]"
          dir="rtl"
        />
        <p className="text-xs text-muted-foreground text-right">
          נוספות להנחיות של כרמן רק בשיחות שנפתחו דרך האוטומציה הזו (עד 2000
          תווים). כללי האישור והבטיחות לא משתנים.
        </p>
      </div>
    </>
  );
}
