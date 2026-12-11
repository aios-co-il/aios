import { CONTENT_TYPES } from "./copyText";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Buttons that pick the copy content type. */
export function ContentTypePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label>סוג הקופי</Label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {CONTENT_TYPES.map((type) => (
          <button
            key={type.value}
            type="button"
            onClick={() => onChange(type.value)}
            className={cn(
              "rounded-xl border px-3 py-2 text-sm",
              value === type.value
                ? "border-violet-500 bg-violet-50 dark:bg-violet-950/30"
                : "hover:bg-muted/60",
            )}
          >
            {type.label}
          </button>
        ))}
      </div>
    </div>
  );
}
