import { useState } from "react";
import { toast } from "@/hooks/use-toast";
import { rerunRun } from "./rerunRun";
import type { AutomationLog } from "./types";

/**
 * A run can fail long after it was logged — a WhatsApp provider may accept a
 * message and only later report that it was never delivered. Recovering those
 * one by one is impractical when a provider outage stalls a whole morning.
 */
export function useRetryAllFailed(
  automationId: string,
  logs: Array<AutomationLog>,
  refetch: () => unknown,
) {
  const [retryingFailed, setRetryingFailed] = useState(false);
  const [retryProgress, setRetryProgress] = useState({ done: 0, total: 0 });
  const failedLogs = logs.filter((log) => log.success === false && log.payload);

  async function handleRetryAllFailed() {
    if (!failedLogs.length) {
      return;
    }
    setRetryingFailed(true);
    setRetryProgress({ done: 0, total: failedLogs.length });
    let succeeded = 0;
    try {
      // Sequential: a provider that is rate limiting or refusing sends should not
      // be hit with the whole backlog at once.
      for (const [index, log] of failedLogs.entries()) {
        const { error } = await rerunRun(automationId, log.payload);
        if (!error) {
          succeeded += 1;
        }
        setRetryProgress({ done: index + 1, total: failedLogs.length });
      }
      toast({
        title: "ההרצות החוזרות הופעלו",
        description: `${succeeded} מתוך ${failedLogs.length} נשלחו מחדש. בדוק את ההיסטוריה לתוצאה.`,
      });
      setTimeout(() => refetch(), 2000);
    } catch (err) {
      toast({
        title: "שגיאה בהרצה חוזרת",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setRetryingFailed(false);
      setRetryProgress({ done: 0, total: 0 });
    }
  }

  return { failedLogs, retryingFailed, retryProgress, handleRetryAllFailed };
}
