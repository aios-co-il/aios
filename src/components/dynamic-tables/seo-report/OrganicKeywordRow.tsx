import { ArrowDown, ArrowUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { OrganicKeyword } from "./seoReportTypes";

/** Formats an optional count with locale separators, or "-". */
function countOrDash(value: number | null | undefined): string {
  return value != null ? Number(value).toLocaleString() : "-";
}

/** Badge colour for keyword difficulty: easy, medium or hard. */
function kdVariant(kd: number): "default" | "secondary" | "destructive" {
  if (kd <= 20) {
    return "default";
  }
  return kd <= 50 ? "secondary" : "destructive";
}

/** Shows how many places the keyword moved since last month. */
function PositionChange({ change }: { change: number | null }) {
  if (change === null || change === 0) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${change > 0 ? "text-green-600" : "text-red-500"}`}
    >
      {change > 0 ? (
        <ArrowUp className="h-3 w-3" />
      ) : (
        <ArrowDown className="h-3 w-3" />
      )}
      {Math.abs(change)}
    </span>
  );
}

/** One organic keyword row: keyword, position, change, traffic, volume, KD. */
export function OrganicKeywordRow({ kw }: { kw: OrganicKeyword }) {
  const posChange =
    kw.position_prev_month != null
      ? kw.position_prev_month - (kw.position || 0)
      : null;
  return (
    <tr className="border-b last:border-0 hover:bg-muted/30">
      <td className="p-3 font-medium">{String(kw.keyword || "")}</td>
      <td className="p-3 text-center">
        <Badge variant="secondary" className="font-mono">
          {kw.position ?? "-"}
        </Badge>
      </td>
      <td className="p-3 text-center">
        <PositionChange change={posChange} />
      </td>
      <td className="p-3 text-center">{countOrDash(kw.traffic)}</td>
      <td className="p-3 text-center">{countOrDash(kw.volume)}</td>
      <td className="p-3 text-center">
        <Badge variant={kdVariant(kw.kd)} className="text-xs">
          {kw.kd ?? "-"}
        </Badge>
      </td>
    </tr>
  );
}
