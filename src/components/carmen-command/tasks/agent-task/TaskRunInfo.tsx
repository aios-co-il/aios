import { fmt } from "./agentTaskFields";
import type { AgentTaskFormState } from "./useAgentTaskForm";

/** The last and next run, and the last error or output. */
export function TaskRunInfo({ form }: { form: AgentTaskFormState }) {
  const { task } = form;
  const lastOutput =
    task?.result?.final_output ?? task?.result?.last_output ?? null;
  const lastError = task?.result?.last_error ?? task?.result?.error ?? null;

  return (
    <>
      {task && (
        <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-xs">
          <p>
            ריצה אחרונה: {fmt(task.last_run)} · ריצה הבאה:{" "}
            {fmt(
              task.next_run ??
                (task.status === "pending" ? task.scheduled_at : null),
            )}
          </p>
          {lastError && (
            <p className="text-destructive">
              שגיאה אחרונה: {String(lastError).slice(0, 300)}
            </p>
          )}
          {lastOutput && (
            <details>
              <summary className="cursor-pointer">תוצאה אחרונה</summary>
              <p className="mt-1 whitespace-pre-wrap">
                {String(lastOutput).slice(0, 2000)}
              </p>
            </details>
          )}
        </div>
      )}
    </>
  );
}
