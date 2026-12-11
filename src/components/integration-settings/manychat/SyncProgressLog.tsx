import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { SyncResult } from "./syncJobTypes";
import type { ManyChatSyncState } from "./useManyChatSync";

/** A log line for one lead's result. */
function resultLine(result: SyncResult) {
  const who = result.leadName || result.leadId?.slice(0, 8);
  if (result.success) {
    return `✓ ${who} → ${result.subscriberId}`;
  }
  if (result.skipped) {
    return `⚠ ${who} - דילוג (${result.error?.slice(0, 50)}...)`;
  }
  return `✗ ${who} - ${result.error}`;
}

/** The colour of a result line. */
function resultTone(result: SyncResult) {
  if (result.success) {
    return "text-primary";
  }
  return result.skipped ? "text-amber-600" : "text-destructive";
}

/** The progress bar while a job runs or has run. */
export function SyncProgressBar({ sync }: { sync: ManyChatSyncState }) {
  const { progress } = sync;
  const done = progress.processed + progress.failed;
  const percent = progress.total > 0 ? (done / progress.total) * 100 : 0;
  if (!sync.isJobRunning && progress.total <= 0) {
    return null;
  }
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span>התקדמות</span>
        <span>
          {done} / {progress.total}
        </span>
      </div>
      <Progress value={percent} />
      <p className="text-xs text-muted-foreground">
        נותרו {progress.remaining} לידים • {progress.failed} נכשלו
      </p>
    </div>
  );
}

/** The job's result log, newest first. */
export function SyncResultsLog({ results }: { results: Array<SyncResult> }) {
  if (!results || results.length === 0) {
    return null;
  }
  return (
    <div className="space-y-2">
      <Label>לוג תוצאות (50 אחרונים)</Label>
      <ScrollArea className="h-48 rounded border p-2">
        <div className="space-y-1 text-xs font-mono">
          {results
            .slice()
            .reverse()
            .map((result, idx) => (
              <div key={idx} className={resultTone(result)}>
                {resultLine(result)}
              </div>
            ))}
        </div>
      </ScrollArea>
    </div>
  );
}
