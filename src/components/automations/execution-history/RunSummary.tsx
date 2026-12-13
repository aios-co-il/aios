import { CheckCircle, ChevronDown, ChevronLeft, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/formatDateTime";
import type { AutomationLog, FlowStepResult } from "./types";

interface RunSummaryProps {
  log: AutomationLog;
  isFlow: boolean;
  flowSteps: Array<FlowStepResult>;
  isExpanded: boolean;
}

/** The run's row: result icon, time, duration, steps passed and error badge. */
export function RunSummary({
  log,
  isFlow,
  flowSteps,
  isExpanded,
}: RunSummaryProps) {
  const triggeredAt = formatDateTime(log.triggered_at) || "—";
  return (
    <div className="flex items-center gap-2">
      {log.success ? (
        <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
      ) : (
        <XCircle className="h-4 w-4 text-destructive shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{triggeredAt}</span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {log.execution_time_ms && (
            <span className="text-xs text-muted-foreground">
              {log.execution_time_ms}ms
            </span>
          )}
          {isFlow && flowSteps.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {flowSteps.filter((s) => s.success).length}/{flowSteps.length}{" "}
              שלבים
            </span>
          )}
          {log.error_message && (
            <Badge variant="destructive" className="text-[10px] h-4">
              שגיאה
            </Badge>
          )}
        </div>
      </div>
      {isExpanded ? (
        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
      ) : (
        <ChevronLeft className="h-4 w-4 text-muted-foreground shrink-0" />
      )}
    </div>
  );
}
