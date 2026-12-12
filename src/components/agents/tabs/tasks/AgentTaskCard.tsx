import { Play, Trash2, Calendar } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { he } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { STATUS_META, type AgentTaskRow } from "./taskMeta";
import { formatIsraelTime, summarizeLastRun } from "./taskRunSummary";
import { AgentTaskTitleRow } from "./AgentTaskTitleRow";

/** One task: status, schedule, times, last output, and run/delete buttons. */
export function AgentTaskCard({
  task,
  onRun,
  runDisabled,
  onDelete,
}: {
  task: AgentTaskRow;
  onRun: () => void;
  runDisabled: boolean;
  onDelete: () => void;
}) {
  const meta = STATUS_META[task.status] ?? STATUS_META.pending;
  const Icon = meta.icon;
  const { lastOutput, sendStatus } = summarizeLastRun(task);

  return (
    <Card className="p-3">
      <div className="flex items-start gap-3">
        <Icon
          className={`h-4 w-4 mt-1 shrink-0 ${meta.color} ${task.status === "running" ? "animate-spin" : ""}`}
        />
        <div className="flex-1 min-w-0">
          <AgentTaskTitleRow
            task={task}
            statusLabel={meta.label}
            sendStatus={sendStatus}
          />
          {task.description && (
            <p className="text-xs text-muted-foreground line-clamp-2">
              {task.description}
            </p>
          )}
          <AgentTaskTimes task={task} />
          {lastOutput ? <LastRunOutput output={lastOutput} /> : null}
        </div>
        <div className="flex gap-1 shrink-0">
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={onRun}
            disabled={runDisabled}
            title="הפעל"
          >
            <Play className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={onDelete}
            title="מחק"
          >
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** When it is scheduled (Israel time), when it was created and last run. */
function AgentTaskTimes({ task }: { task: AgentTaskRow }) {
  const scheduledIl = formatIsraelTime(task.scheduled_at);
  const lastRunIl = formatIsraelTime(task.last_run);

  return (
    <div className="flex gap-3 mt-1 text-[10px] text-muted-foreground flex-wrap">
      {scheduledIl && (
        <span className="font-medium text-foreground">
          <Calendar className="h-3 w-3 inline me-1" />
          מתוזמן ל-{scheduledIl} (שעון ישראל)
        </span>
      )}
      <span>
        נוצר{" "}
        {formatDistanceToNow(new Date(task.created_at), {
          locale: he,
          addSuffix: true,
        })}
      </span>
      {lastRunIl && <span>הופעל: {lastRunIl}</span>}
    </div>
  );
}

/** The last run's output, folded, cut to 800 characters. */
function LastRunOutput({ output }: { output: unknown }) {
  return (
    <Collapsible className="mt-2">
      <CollapsibleTrigger className="text-[10px] text-primary hover:underline">
        הצג תוצאת ריצה אחרונה ▾
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="text-[10px] bg-muted p-2 rounded mt-1 whitespace-pre-wrap break-words max-h-40 overflow-auto">
          {String(output).slice(0, 800)}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}
