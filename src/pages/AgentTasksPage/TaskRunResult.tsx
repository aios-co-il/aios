import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { readTaskResult } from "@/components/agents/tabs/tasks/taskResult";

/** Show failed-run outcomes immediately, retaining the normal completed-run toggle. */
export function TaskRunResult({
  status,
  result,
  children,
}: {
  status: string;
  result: unknown;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!result || (status !== "completed" && status !== "failed")) {
    return null;
  }

  const parsed = readTaskResult(result);
  const failed = status === "failed";
  return (
    <div className="mt-2 space-y-2">
      {failed && parsed.error && (
        <p className="text-xs text-destructive">{parsed.error}</p>
      )}
      {failed &&
        parsed.parallel_results.map((outcome, i) => {
          const unsuccessful =
            !!outcome.error || outcome.result?.success === false;
          return (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span>{outcome.subtask}</span>
              <Badge variant={unsuccessful ? "destructive" : "secondary"}>
                {unsuccessful
                  ? "נכשלה"
                  : outcome.result
                    ? "הושלמה"
                    : "ללא תוצאה"}
              </Badge>
            </div>
          );
        })}
      {!failed && (
        <button
          className="flex items-center gap-1 text-xs text-primary hover:underline"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
          {expanded ? "הסתר תוצאה" : "הצג תוצאה"}
        </button>
      )}
      {(failed || expanded) && children}
    </div>
  );
}
