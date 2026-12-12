import { formatGscCtrPercent } from "@/lib/gscFormat";
import { cn } from "@/lib/utils";
import {
  formatGscNumber,
  shownGscRank,
  type GscRankOptions,
} from "./gscQueryFilters";
import type { GscKeywordData } from "./gscTypes";

/** Rank pill coloured by tier, or a dash when not in the Top 20. */
function GscRankBadge({ shown }: { shown: number | null }) {
  if (shown == null) {
    return (
      <span className="text-xs text-muted-foreground" title="לא בטופ 20">
        —
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-medium",
        shown <= 3
          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          : shown <= 10
            ? "bg-primary/10 text-primary"
            : "bg-muted text-muted-foreground",
      )}
    >
      {shown.toFixed(1)}
    </span>
  );
}

/** One query with its shown rank, clicks, impressions and CTR. */
export function GscQueryRow({
  row,
  rankOpts,
}: {
  row: GscKeywordData;
  rankOpts: GscRankOptions;
}) {
  return (
    <tr className="border-b hover:bg-muted/50">
      <td
        className="py-1.5 px-3 font-medium max-w-[300px] truncate"
        title={row.keyword}
      >
        {row.keyword}
      </td>
      <td className="text-center py-1.5 px-3">
        <GscRankBadge shown={shownGscRank(row, rankOpts)} />
      </td>
      <td className="text-center py-1.5 px-3">{formatGscNumber(row.clicks)}</td>
      <td className="text-center py-1.5 px-3">
        {formatGscNumber(row.impressions)}
      </td>
      <td className="text-center py-1.5 px-3">
        {formatGscCtrPercent(row.ctr) ?? "—"}
      </td>
    </tr>
  );
}
