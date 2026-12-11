import type { ReactNode } from "react";
import { X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatGscCtrPercent } from "@/lib/gscFormat";

import { formatNumber } from "./formatNumber";
import { GscRankBadge } from "./GscRankBadge";
import type { RankOptions, trackedKeywordMatches } from "./gscQueries";

/** One tracked phrase: its figures when Search Console has it, else "not found". */
export function TrackedKeywordRow({
  item,
  rankOpts,
  onRemove,
}: {
  item: ReturnType<typeof trackedKeywordMatches>[number];
  rankOpts: RankOptions;
  onRemove: () => void;
}) {
  return (
    <div
      className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-3 rounded-lg transition-colors ${
        item.found
          ? "bg-muted/30 hover:bg-muted/50"
          : "bg-destructive/10 hover:bg-destructive/20"
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0 w-full">
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 p-0 hover:bg-destructive/20"
          onClick={onRemove}
        >
          <X className="h-3 w-3" />
        </Button>
        <span className="text-sm truncate flex-1" title={item.keyword}>
          {item.keyword}
        </span>
      </div>

      {item.found && item.data ? (
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-sm w-full sm:w-auto sm:shrink-0">
          <Figure label="חשיפות" width="min-w-[56px]">
            {formatNumber(item.data.impressions)}
          </Figure>
          <Figure label="קליקים" width="min-w-[48px]">
            {formatNumber(item.data.clicks)}
          </Figure>
          <Figure label="CTR" width="min-w-[48px]">
            {formatGscCtrPercent(item.data.ctr) ?? "—"}
          </Figure>
          <GscRankBadge
            query={item.keyword}
            position={item.data.position}
            rankOpts={rankOpts}
          />
        </div>
      ) : (
        <Badge
          variant="outline"
          className="text-destructive border-destructive"
        >
          לא נמצא
        </Badge>
      )}
    </div>
  );
}

/** A small label above a figure. */
function Figure({
  label,
  width,
  children,
}: {
  label: string;
  width: string;
  children: ReactNode;
}) {
  return (
    <div className={`text-center ${width}`}>
      <span className="text-muted-foreground text-xs">{label}</span>
      <p className="font-medium">{children}</p>
    </div>
  );
}
