import { cn } from "@/lib/utils";
import type { LangFilter } from "./keywordLang";

const LANG_OPTIONS: Array<{ value: LangFilter; label: string }> = [
  { value: "all", label: "הכל" },
  { value: "he", label: "עברית" },
  { value: "en", label: "English" },
];

/** A number in Hebrew locale grouping. */
function formatNumber(num: number): string {
  return new Intl.NumberFormat("he-IL").format(num);
}

/** The all / Hebrew / English switch, each with its keyword count. */
export function KeywordLangToggle({
  value,
  counts,
  onChange,
}: {
  value: LangFilter;
  counts: Record<LangFilter, number>;
  onChange: (next: LangFilter) => void;
}) {
  return (
    <div className="inline-flex rounded-md border bg-background p-0.5">
      {LANG_OPTIONS.map((option) => (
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
          {option.label} ({formatNumber(counts[option.value])})
        </button>
      ))}
    </div>
  );
}
