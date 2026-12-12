import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CarmenFieldProps } from "./types";

const PHONE_INPUT_ID = "carmen-phone-input";

/** The phone numbers the agent answers; Enter or "הוסף" adds one. */
export function CarmenPhoneScope({
  configuration,
  onConfigChange,
}: CarmenFieldProps) {
  const phones: Array<string> = configuration?.carmen_allowed_phones || [];
  function updatePhones(next: Array<string>) {
    onConfigChange("carmen_allowed_phones", next);
  }
  function addFromInput() {
    const input = document.getElementById(
      PHONE_INPUT_ID,
    ) as HTMLInputElement | null;
    const val = input?.value.trim();
    if (val && !phones.includes(val)) {
      updatePhones([...phones, val]);
      if (input) {
        input.value = "";
      }
    }
  }
  return (
    <div className="space-y-2">
      <Label className="text-right block">מספרי טלפון מורשים</Label>
      {phones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {phones.map((p, i) => (
            <Badge
              key={`${p}-${i}`}
              variant="secondary"
              className="flex items-center gap-1 pr-1"
              dir="ltr"
            >
              <button
                type="button"
                onClick={() =>
                  updatePhones(phones.filter((_, idx) => idx !== i))
                }
                className="text-red-500 hover:text-red-700 px-1"
                aria-label="הסר מספר"
              >
                ×
              </button>
              <span>{p}</span>
            </Badge>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Input
          id={PHONE_INPUT_ID}
          type="tel"
          placeholder="972501234567"
          dir="ltr"
          className="flex-1"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addFromInput();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={addFromInput}>
          הוסף
        </Button>
      </div>
      <p className="text-xs text-muted-foreground text-right">
        הקלד מספר ולחץ Enter או "הוסף". ניתן להוסיף מספרים רבים.
      </p>
      {phones.length > 0 && (
        <div className="flex items-center gap-1 bg-green-500/10 border border-green-500/30 rounded p-2">
          <span className="text-xs text-green-600 text-right flex-1">
            ✅ {phones.length} מספרים מורשים
          </span>
        </div>
      )}
    </div>
  );
}
