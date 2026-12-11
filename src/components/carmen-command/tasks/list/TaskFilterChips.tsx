import { FILTERS, type TaskFilter } from "@/lib/carmenTaskRows";

/** The filter chips with open counts; "system" only when system jobs are visible. */
export function TaskFilterChips({
  filter,
  onFilterChange,
  counts,
  systemJobsVisible,
}: {
  filter: TaskFilter;
  onFilterChange: (f: TaskFilter) => void;
  counts: Record<string, number>;
  systemJobsVisible: boolean | undefined;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {FILTERS.filter((f) => f.value !== "system" || systemJobsVisible).map(
        (f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => onFilterChange(f.value)}
            className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
              filter === f.value
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted"
            }`}
          >
            {f.label}
            {counts[f.value] ? (
              <span className="ms-1 opacity-70">{counts[f.value]}</span>
            ) : null}
          </button>
        ),
      )}
    </div>
  );
}
