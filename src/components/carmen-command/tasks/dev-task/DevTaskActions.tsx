import { Button } from "@/components/ui/button";
import type { DevTask } from "@/lib/devTasks";

/** Status buttons of an open dev task: approve, dispatch, done and cancel. */
export function DevTaskActions({
  task,
  busy,
  onAction,
}: {
  task: DevTask;
  busy: boolean;
  onAction: (action: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {task.status === "draft" && (
        <Button size="sm" onClick={() => onAction("approve")} disabled={busy}>
          אישור
        </Button>
      )}
      {task.status === "approved" && (
        <Button size="sm" onClick={() => onAction("dispatch")} disabled={busy}>
          שליחה ל-
          {task.assigned_agent === "cursor" ? "Cursor" : task.assigned_agent}
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction("mark_done")}
        disabled={busy}
      >
        סימון כהושלם
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="text-destructive"
        onClick={() => onAction("cancel")}
        disabled={busy}
      >
        ביטול המשימה
      </Button>
    </div>
  );
}
