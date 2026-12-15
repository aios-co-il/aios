import { cn } from "@/lib/utils";
import type { LeadValueFilterMode } from "@/lib/leadStageFilter";

/** Show/hide switch beside a filter: "hide" excludes the selected values. */
export function FilterModeToggle({
  value,
  onChange,
}: {
  value: LeadValueFilterMode;
  onChange: (mode: LeadValueFilterMode) => void;
}) {
  return (
    <div className="flex rounded-md border p-0.5">
      {(["show", "hide"] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          className={cn(
            "rounded-sm px-3 py-1 text-xs",
            value === mode
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent",
          )}
          onClick={() => onChange(mode)}
        >
          {mode === "show" ? "הצג" : "הסתר"}
        </button>
      ))}
    </div>
  );
}
