import { Button } from "@/components/ui/button";
import { STATUS_LABELS } from "@/lib/devTasks";
import { DevTaskActions } from "./DevTaskActions";
import { DevTaskHistory } from "./DevTaskHistory";
import { DevTaskLinks } from "./DevTaskLinks";
import { useDevTask } from "./useDevTask";

/** Shows a saved dev task with its brief, links, actions and history. */
export function DevTaskView({
  tenantId,
  devTaskId,
  onDone,
}: {
  tenantId: string | null;
  devTaskId: string;
  onDone: () => void;
}) {
  const { detail, act } = useDevTask(tenantId, devTaskId);
  if (detail.isLoading) {
    return <p className="text-sm text-muted-foreground">טוען…</p>;
  }
  const t = detail.data?.task;
  if (!t) {
    return <p className="text-sm text-muted-foreground">המשימה לא נמצאה.</p>;
  }
  const open = !["done", "cancelled"].includes(t.status);
  return (
    <div className="space-y-3 text-sm" dir="rtl">
      <p className="text-base font-medium">{t.title}</p>
      <p className="text-xs text-muted-foreground">
        {STATUS_LABELS[t.status] ?? t.status} · {t.assigned_agent} · עדיפות{" "}
        {t.priority}
      </p>
      {[
        ["הבעיה", t.problem],
        ["מה צריך לקרות", t.expected_behavior],
        ["מה קורה היום", t.current_behavior],
        ["קריטריוני קבלה", t.acceptance_criteria],
        ["שגיאת שליחה", t.dispatch_error],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k as string}>
            <p className="text-xs font-medium text-muted-foreground">{k}</p>
            <p className="whitespace-pre-wrap">{v}</p>
          </div>
        ))}
      <DevTaskLinks task={t} />
      {open && (
        <DevTaskActions
          task={t}
          busy={act.isPending}
          onAction={(action) => act.mutate(action)}
        />
      )}
      <DevTaskHistory events={detail.data?.events} />
      <Button variant="ghost" onClick={onDone}>
        חזרה
      </Button>
    </div>
  );
}
