import { cn } from "@/lib/utils";
import type { SeoPlanMode } from "./useSeoPlanRun";

/** The three ways Carmen can build the plan; improving needs an existing plan. */
export function SeoModeOptions({
  mode,
  hasPlan,
  onModeChange,
}: {
  mode: SeoPlanMode;
  hasPlan: boolean;
  onModeChange: (mode: SeoPlanMode) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {[
        {
          id: "autopilot",
          title: "כרמן עושה הכול",
          text: "פרומפט אחד ותוכנית מלאה",
        },
        {
          id: "brief",
          title: "מתוך הבריף",
          text: "בריף + נתונים אמיתיים",
        },
        {
          id: "fill",
          title: "מילוי ושיפור",
          text: "שיפור תוכנית קיימת",
          disabled: !hasPlan,
        },
      ].map((option) => (
        <button
          key={option.id}
          disabled={option.disabled}
          onClick={() => onModeChange(option.id as SeoPlanMode)}
          className={cn(
            "rounded-xl border p-3 text-right",
            mode === option.id
              ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/10"
              : "hover:bg-muted/50",
            option.disabled && "opacity-40",
          )}
        >
          <div className="text-xs font-bold">{option.title}</div>
          <div className="mt-1 text-[10px] text-muted-foreground">
            {option.text}
          </div>
        </button>
      ))}
    </div>
  );
}
