import { Clock, Play, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface HistoryHeaderProps {
  failedCount: number;
  retryingFailed: boolean;
  retryProgress: { done: number; total: number };
  onRefresh: () => void;
  onRetryAll: () => void;
}

/** Title, refresh button and the retry-all-failures button. */
export function HistoryHeader({
  failedCount,
  retryingFailed,
  retryProgress,
  onRefresh,
  onRetryAll,
}: HistoryHeaderProps) {
  return (
    <SheetHeader className="p-4 border-b">
      <div className="flex items-center justify-between">
        <SheetTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          היסטוריית ריצות
        </SheetTitle>
        <Button
          variant="ghost"
          size="icon"
          onClick={onRefresh}
          className="h-8 w-8"
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
      {failedCount > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2 w-full gap-2"
          disabled={retryingFailed}
          onClick={onRetryAll}
        >
          {retryingFailed ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              שולח מחדש {retryProgress.done}/{retryProgress.total}
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              הרץ מחדש את כל הכשלונות ({failedCount})
            </>
          )}
        </Button>
      )}
    </SheetHeader>
  );
}
