import { useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { HistoryHeader } from "./HistoryHeader";
import { HistoryEmpty, HistoryLoading } from "./HistoryStates";
import { RunRow } from "./RunRow";
import { useAutomationLogs } from "./useAutomationLogs";
import { useRerun } from "./useRerun";
import { useRetryAllFailed } from "./useRetryAllFailed";

interface ExecutionHistoryPanelProps {
  open: boolean;
  onClose: () => void;
  automationId: string;
}

/** Side sheet with an automation's last runs, their steps and re-runs. */
export function ExecutionHistoryPanel({
  open,
  onClose,
  automationId,
}: ExecutionHistoryPanelProps) {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const {
    data: logs = [],
    isLoading,
    refetch,
  } = useAutomationLogs(open, automationId);
  const { rerunningId, handleRerun } = useRerun(automationId, refetch);
  const retry = useRetryAllFailed(automationId, logs, refetch);

  function toggleLog(logId: string) {
    setExpandedLogId((prev) => (prev === logId ? null : logId));
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="right"
        className="w-[460px] sm:w-[520px] p-0 flex flex-col"
        dir="rtl"
      >
        <HistoryHeader
          failedCount={retry.failedLogs.length}
          retryingFailed={retry.retryingFailed}
          retryProgress={retry.retryProgress}
          onRefresh={() => refetch()}
          onRetryAll={retry.handleRetryAllFailed}
        />
        <ScrollArea className="flex-1">
          {isLoading ? (
            <HistoryLoading />
          ) : logs.length === 0 ? (
            <HistoryEmpty />
          ) : (
            <div className="divide-y">
              {logs.map((log) => (
                <RunRow
                  key={log.id}
                  log={log}
                  isExpanded={expandedLogId === log.id}
                  isRerunning={rerunningId === log.id}
                  onToggle={() => toggleLog(log.id)}
                  onRerun={handleRerun}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
