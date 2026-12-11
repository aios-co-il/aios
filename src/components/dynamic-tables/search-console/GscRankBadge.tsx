import { cn } from "@/lib/utils";

import { type RankOptions, shownRank } from "./gscQueries";

/** A rank pill (green top 3, primary first page), or a dash outside the top 20. */
export function GscRankBadge({
  query,
  position,
  rankOpts,
}: {
  query: string;
  position: number;
  rankOpts: RankOptions;
}) {
  const shown = shownRank({ query, position }, rankOpts);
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
