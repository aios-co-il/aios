import { KIND_COLORS } from "./nodeKind";

const ENTRIES: Array<[string, string]> = [
  ["component", "קומפוננטה"],
  ["hook", "Hook"],
  ["page", "עמוד"],
  ["edge_function", "Edge Function"],
  ["lib", "ליבה/עזר"],
  ["concept", "מושג"],
  ["rationale", "רציונל"],
];

/** The color key of the node kinds. */
export function GraphLegend() {
  return (
    <div
      className="flex flex-wrap gap-3 text-xs text-muted-foreground"
      dir="rtl"
    >
      {ENTRIES.map(([key, label]) => (
        <span key={key} className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: KIND_COLORS[key] }}
          />
          {label}
        </span>
      ))}
    </div>
  );
}
