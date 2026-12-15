import { cn } from "@/lib/utils";
import { formatGscNumber } from "./gscQueryFilters";
import type { GscLangFilter } from "./gscTypes";

const OPTIONS: Array<{ value: GscLangFilter; label: string }> = [
  { value: "all", label: "הכל" },
  { value: "he", label: "עברית" },
  { value: "en", label: "English" },
];

/** All / Hebrew / English switch with a count on each option. */
export function GscLangToggle({
  value,
  counts,
  onChange,
}: {
  value: GscLangFilter;
  counts: Record<GscLangFilter, number>;
  onChange: (lang: GscLangFilter) => void;
}) {
  return (
    <div className="inline-flex rounded-md border bg-background p-0.5">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "px-2.5 h-7 text-xs font-medium rounded-sm transition-colors",
            value === option.value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted",
          )}
        >
          {option.label} ({formatGscNumber(counts[option.value])})
        </button>
      ))}
    </div>
  );
}
