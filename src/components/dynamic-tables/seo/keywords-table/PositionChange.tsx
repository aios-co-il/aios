import { ArrowDown, ArrowUp } from "lucide-react";
import { formatDecimal } from "./keywordFormat";

/** A rank change: green up arrow when the rank improved, red down when it dropped. */
export function PositionChange({ value }: { value: number | null }) {
  if (value === null || value === undefined) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const rounded = Math.round(value * 10) / 10;
  if (rounded === 0) {
    return <span className="text-xs text-muted-foreground">ללא שינוי</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${rounded > 0 ? "text-green-600" : "text-red-500"}`}
    >
      {rounded > 0 ? (
        <ArrowUp className="h-3 w-3" />
      ) : (
        <ArrowDown className="h-3 w-3" />
      )}
      {formatDecimal(Math.abs(rounded))}
    </span>
  );
}
