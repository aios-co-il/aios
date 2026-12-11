import { Play, RefreshCw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ManyChatSyncState } from "./useManyChatSync";

/** The start button's label: how many leads, or how many conflicts it resets. */
function startLabel(sync: ManyChatSyncState) {
  const conflicts = sync.leadsToSync?.conflicts || 0;
  return sync.resetBeforeSync && conflicts > 0
    ? `התחל סנכרון (איפוס ${conflicts} קונפליקטים)`
    : `התחל סנכרון (${sync.leadsToSync?.count || 0} לידים)`;
}

/** Start or stop, and refresh. */
export function SyncButtons({ sync }: { sync: ManyChatSyncState }) {
  const { leadsToSync, resetBeforeSync, start, stop } = sync;
  const nothingToDo =
    (!leadsToSync?.count && !resetBeforeSync) ||
    (resetBeforeSync && !leadsToSync?.conflicts && !leadsToSync?.count);

  return (
    <div className="flex gap-2">
      {sync.isJobRunning ? (
        <Button
          onClick={() => stop.mutate()}
          variant="destructive"
          className="flex-1"
          disabled={stop.isPending}
        >
          <Square className="h-4 w-4 ml-2" />
          עצור סנכרון
        </Button>
      ) : (
        <Button
          onClick={() => start.mutate()}
          disabled={nothingToDo || start.isPending}
          className="flex-1"
        >
          <Play className="h-4 w-4 ml-2" />
          {startLabel(sync)}
        </Button>
      )}
      <Button
        variant="outline"
        onClick={sync.refresh}
        disabled={sync.isJobRunning}
      >
        <RefreshCw className="h-4 w-4" />
      </Button>
    </div>
  );
}
