import { israelDateTime } from "./israelTime";
import type { SystemCronRun } from "./useSystemJob";

/** A job's last runs with their Israel start time and outcome. */
export function SystemJobHistory({
  history,
}: {
  history: Array<SystemCronRun>;
}) {
  if (history.length === 0) {
    return null;
  }
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">ריצות אחרונות</p>
      {history.map((r) => (
        <div
          key={r.runid}
          className="flex items-center justify-between rounded border px-2 py-1 text-xs"
        >
          <span>{israelDateTime(r.start_time)}</span>
          <span
            className={
              r.status === "succeeded" ? "text-green-600" : "text-destructive"
            }
          >
            {r.status === "succeeded" ? "הצליחה" : r.status}
          </span>
        </div>
      ))}
    </div>
  );
}
