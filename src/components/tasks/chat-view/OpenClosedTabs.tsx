import { CheckCircle2, CircleDot, LayoutList } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OpenClosedFilter } from "@/lib/taskFilters";

// Tabs share one brand style; the icon and label tell them apart, not hue.
const TAB_STYLE = {
  active: "bg-card text-foreground shadow-elevation-1",
  idle: "text-muted-foreground hover:text-foreground",
  countActive:
    "bg-brand-accent-100 text-brand-accent-800 dark:bg-brand-accent-900 dark:text-brand-accent-200",
  countIdle: "bg-background/60 text-muted-foreground",
};

const OPEN_CLOSED_TABS: Array<{
  value: OpenClosedFilter;
  label: string;
  icon: typeof LayoutList;
}> = [
  { value: "all", label: "הכל", icon: LayoutList },
  { value: "open", label: "פתוחות", icon: CircleDot },
  { value: "done", label: "סגורות", icon: CheckCircle2 },
];

/** The all / open / done tabs over the chat list, each with its count. */
export function OpenClosedTabs({
  value,
  counts,
  onChange,
}: {
  value: OpenClosedFilter;
  counts: Record<OpenClosedFilter, number>;
  onChange: (value: OpenClosedFilter) => void;
}) {
  return (
    <div className="flex items-center gap-0.5 min-w-0 rounded-xl bg-muted p-1">
      {OPEN_CLOSED_TABS.map((tab) => {
        const active = value === tab.value;
        const Icon = tab.icon;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            className={cn(
              "h-7 flex-1 rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center justify-center gap-0.5 px-1 min-w-0",
              active ? TAB_STYLE.active : TAB_STYLE.idle,
            )}
          >
            <Icon className="h-3 w-3 shrink-0" />
            <span className="truncate">{tab.label}</span>
            <span
              className={cn(
                "min-w-4 rounded-full px-1 text-[10px] leading-4 font-bold",
                active ? TAB_STYLE.countActive : TAB_STYLE.countIdle,
              )}
            >
              {counts[tab.value]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
