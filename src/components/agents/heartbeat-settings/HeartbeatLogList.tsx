import { z } from "zod";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Tables } from "@/integrations/supabase/types";

/** The last heartbeat runs, each with its summary and actions. */
export function HeartbeatLogList({
  logs,
}: {
  logs: Array<Tables<"heartbeat_logs">>;
}) {
  return (
    <div className="bg-muted/30 rounded-xl p-4">
      <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
        <Clock className="h-4 w-4" />
        הרצות אחרונות
      </h3>
      {logs.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-4">
          אין הרצות עדיין
        </p>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <HeartbeatLogItem key={log.id} log={log} />
          ))}
        </div>
      )}
    </div>
  );
}

/** One run: when, how many tasks it reviewed, summary and actions. */
function HeartbeatLogItem({ log }: { log: Tables<"heartbeat_logs"> }) {
  const actions = readHeartbeatActions(log.actions_taken);

  return (
    <div className="border rounded-lg p-3 bg-background text-xs space-y-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-medium">
          {format(new Date(log.triggered_at), "dd/MM/yyyy HH:mm")}
        </span>
        <Badge variant="outline" className="text-[10px]">
          {log.tasks_reviewed} משימות נסקרו
        </Badge>
      </div>
      <p className="text-muted-foreground whitespace-pre-wrap break-words">
        {log.summary}
      </p>
      {actions.length > 0 && (
        <div className="mt-1 pt-1 border-t">
          {actions.map((action, i) => (
            <div key={i} className="flex items-center gap-1 text-[11px]">
              <ActionIcon type={action.type} />
              <span className="min-w-0 truncate">
                {action.task_title || action.type}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Green for a sent reminder, amber for a released task, red otherwise. */
function ActionIcon({ type }: { type: string | undefined }) {
  if (type === "reminder_sent") {
    return <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" />;
  }

  if (type === "stale_task_released") {
    return <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />;
  }

  return <XCircle className="h-3 w-3 text-red-500 shrink-0" />;
}

const text = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined)
  .catch((ctx) => {
    console.warn("Rejected heartbeat action field", {
      paths: ctx.error.issues.map((issue) => issue.path),
    });
    return undefined;
  });

const heartbeatAction = z.object({ type: z.string(), task_title: text });

/** The heartbeat panel displays known action and task labels only. */
function readHeartbeatActions(value: unknown) {
  return z
    .array(z.unknown())
    .catch((ctx) => {
      if (ctx.input != null) {
        console.warn("Rejected heartbeat action list", {
          paths: ctx.error.issues.map((issue) => issue.path),
        });
      }
      return [];
    })
    .parse(value)
    .flatMap((raw, index) => {
      const p = heartbeatAction.safeParse(raw);

      if (!p.success) {
        console.warn("Rejected heartbeat action", {
          index,
          paths: p.error.issues.map((issue) => issue.path),
        });
        return [];
      }

      return [p.data];
    });
}
