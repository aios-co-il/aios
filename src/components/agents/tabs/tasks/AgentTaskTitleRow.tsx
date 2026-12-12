import { Repeat, Calendar, Send, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SCHEDULE_LABELS, type AgentTaskRow } from "./taskMeta";
import type { SendStatus } from "./taskRunSummary";

/** The task's title with status, schedule, cron, run count and send badges. */
export function AgentTaskTitleRow({
  task,
  statusLabel,
  sendStatus,
}: {
  task: AgentTaskRow;
  statusLabel: string;
  sendStatus: SendStatus;
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap mb-1">
      <h4 className="font-medium truncate">{task.title}</h4>
      <Badge variant="outline" className="text-[10px] h-4">
        {statusLabel}
      </Badge>
      {task.schedule_type && task.schedule_type !== "immediate" && (
        <Badge variant="secondary" className="text-[10px] h-4 gap-1">
          {task.schedule_type === "recurring" ? (
            <Repeat className="h-3 w-3" />
          ) : (
            <Calendar className="h-3 w-3" />
          )}
          {SCHEDULE_LABELS[task.schedule_type] ?? task.schedule_type}
        </Badge>
      )}
      {task.cron_expression && (
        <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded">
          {task.cron_expression}
        </code>
      )}
      {typeof task.run_count === "number" && task.run_count > 0 && (
        <span className="text-[10px] text-muted-foreground">
          רץ {task.run_count}×
        </span>
      )}
      {sendStatus === "sent" && (
        <Badge className="text-[10px] h-4 gap-1 bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30">
          <Send className="h-3 w-3" /> נשלח
        </Badge>
      )}
      {sendStatus === "no-send" && (
        <Badge className="text-[10px] h-4 gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
          <AlertCircle className="h-3 w-3" /> לא נשלחה הודעה
        </Badge>
      )}
    </div>
  );
}
