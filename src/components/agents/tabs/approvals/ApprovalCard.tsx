import { readExecutionResult } from "./executionResult";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Clock, ShieldAlert } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { he } from "date-fns/locale";
import { useApprovalDecision } from "./useApprovalDecision";
import { QueueStatusBadge } from "./QueueStatusBadge";
import type { Tables } from "@/integrations/supabase/types";

/** One approval-queue row, with approve and reject while it is pending. */
export function ApprovalCard({
  item,
  canDecide,
}: {
  item: Tables<"agent_approval_queue">;
  canDecide: boolean;
}) {
  const decide = useApprovalDecision(item);
  const expired = item.expires_at && new Date(item.expires_at) < new Date();
  const result = readExecutionResult(item.execution_result);

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            <span className="font-semibold truncate">
              {item.tool_name || item.action_type || item.title}
            </span>
            <QueueStatusBadge
              status={
                expired && item.status === "pending" ? "expired" : item.status
              }
            />
          </div>
          {item.description && (
            <p className="text-sm text-muted-foreground mt-1 whitespace-pre-line">
              {item.description}
            </p>
          )}
        </div>
        <div className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {formatDistanceToNow(new Date(item.created_at), {
            addSuffix: true,
            locale: he,
          })}
        </div>
      </div>

      {(item.tool_input || item.context || item.proposed_changes) && (
        <pre className="text-xs bg-muted/50 rounded p-2 overflow-auto max-h-48 dir-ltr">
          {JSON.stringify(
            item.tool_input ?? item.proposed_changes ?? item.context,
            null,
            2,
          )}
        </pre>
      )}

      {item.status === "failed" && result?.error && (
        <p className="text-xs text-red-600 dark:text-red-400">
          {String(result.error)}
        </p>
      )}

      {item.expires_at && item.status === "pending" && (
        <p className="text-xs text-muted-foreground">
          תוקף עד: {new Date(item.expires_at).toLocaleString("he-IL")}
        </p>
      )}

      {canDecide && item.status === "pending" && !expired && (
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => decide.mutate("approve")}
            disabled={decide.isPending}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4 ml-1" /> אשר
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => decide.mutate("reject")}
            disabled={decide.isPending}
          >
            <XCircle className="h-4 w-4 ml-1" /> דחה
          </Button>
        </div>
      )}
    </Card>
  );
}
