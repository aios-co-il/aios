import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RefreshCw, Clock } from "lucide-react";
import { useMemo } from "react";
import { lastSyncLabel, oldestSync } from "./category-sync/lastSyncLabel";
import { useCategorySync } from "./category-sync/useCategorySync";
import type { CategoryTable } from "./category-sync/types";

interface Props {
  category: string;
  tables: Array<CategoryTable>;
}

/** The last-sync status and the sync buttons of a report category. */
export function CategorySyncControl({ category, tables }: Props) {
  const {
    syncableTables,
    ahrefsReportTables,
    isSyncing,
    isTrackedSyncing,
    progress,
    handleSyncAll,
    handleSyncTrackedOnly,
  } = useCategorySync(tables);
  const { oldestSyncAt, neverSyncedCount } = useMemo(
    () => oldestSync(syncableTables),
    [syncableTables],
  );
  const { label: lastSyncText, tone: lastSyncTone } = lastSyncLabel(
    syncableTables.length,
    neverSyncedCount,
    oldestSyncAt,
  );
  const anySyncing = isSyncing || isTrackedSyncing;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className={`flex items-center gap-1.5 text-xs ${lastSyncTone}`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{lastSyncText}</span>
            </div>
          </TooltipTrigger>
          {oldestSyncAt && (
            <TooltipContent>
              הדוח הכי ישן בקטגוריה סונכרן ב-
              {oldestSyncAt.toLocaleString("he-IL")}
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>

      {ahrefsReportTables.length > 0 && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleSyncTrackedOnly}
                disabled={anySyncing}
                className="gap-1.5 h-8"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isTrackedSyncing ? "animate-spin" : ""}`}
                />
                {isTrackedSyncing
                  ? `מסנכרן ביטויים במעקב… (${progress.done}/${progress.total})`
                  : `ביטויים במעקב בלבד (${ahrefsReportTables.length})`}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              משיכת ביטויים במעקב בלבד מ-Ahrefs Rank Tracker. לא צורך קרדיטים של
              Site Explorer.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}

      <Button
        size="sm"
        variant="outline"
        onClick={handleSyncAll}
        disabled={anySyncing || syncableTables.length === 0}
        className="gap-1.5 h-8"
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
        />
        {isSyncing
          ? `${category === "seo" ? "מסנכרן Ahrefs…" : "מסנכרן…"} (${progress.done}/${progress.total})`
          : `סנכרן עכשיו${syncableTables.length ? ` (${syncableTables.length})` : ""}`}
      </Button>
    </div>
  );
}
