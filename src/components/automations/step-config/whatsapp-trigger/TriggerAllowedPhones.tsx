import { Label } from "@/components/ui/label";

/** One allowed phone per line; the flow answers only those numbers. */
export function TriggerAllowedPhones({
  value,
  onChange,
}: {
  value: Array<string> | undefined;
  onChange: (phones: Array<string>) => void;
}) {
  const phones = value || [];
  return (
    <div className="space-y-2">
      <Label className="text-right block">מספרי טלפון מאושרים</Label>
      <p className="text-xs text-muted-foreground text-right">
        הכנס מספר אחד בכל שורה, בפורמט בינלאומי ללא + (לדוגמא: 972501234567).
        האוטומציה תגיב רק למספרים אלו.
      </p>
      <textarea
        className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm text-right resize-y font-mono"
        placeholder={"972501234567\n972521234567\n972541234567"}
        value={phones.join("\n")}
        onChange={(e) =>
          onChange(
            e.target.value
              .split("\n")
              .map((p) => p.trim())
              .filter(Boolean),
          )
        }
      />
      {phones.length > 0 && (
        <p className="text-xs text-green-600 text-right font-medium">
          ✓ {phones.length} מספרים מוגדרים — האוטומציה תגיב רק להם
        </p>
      )}
    </div>
  );
}
