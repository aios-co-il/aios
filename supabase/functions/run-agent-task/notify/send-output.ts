import { getErrorMessage } from "../../_shared/errors/error-message.ts";
import { sendCarmenReplyViaActionStep } from "../../_shared/carmen.ts";
import { maybeSendBatchReport } from "../batch/send.ts";
import type { TaskNotify, TaskRun } from "../task-run.ts";
import { resolveNotifyAutomation } from "./automation.ts";
import { originatingNotifyIsValid } from "./originating.ts";

/**
 * Pushes the final output back to the WhatsApp chat the task was spawned from.
 * Best-effort — failures are logged but never fail the task.
 */
export async function sendTaskOutput(
  run: TaskRun,
  notify: TaskNotify,
  output: string,
): Promise<void> {
  const { supabase, task, taskId } = run;
  if (!originatingNotifyIsValid(notify)) {
    console.error(
      "[run-agent-task] refusing WA notify — not pinned to originating chat",
      {
        task_id: taskId,
        chat_id: notify.chat_id,
        is_group: notify.is_group,
      },
    );
  } else if (task.batch_id) {
    // delegate_parallel: DON'T fire one (truncated) WA message per subtask.
    // Only the finisher sends ONE aggregated report (see maybeSendBatchReport).
    await maybeSendBatchReport(supabase, task, notify);
  } else if (output) {
    // Single (non-batch) task → send its own output, as before. Best-effort.
    try {
      const automationId = await resolveNotifyAutomation(
        supabase,
        notify,
        notify.tenant_id,
      );
      if (automationId) {
        const trimmed =
          output.length > 1500 ? output.slice(0, 1497) + "…" : output;
        const ok = await sendCarmenReplyViaActionStep({
          supabase,
          automationId,
          tenantId: notify.tenant_id,
          connectionUserId: notify.connection_user_id,
          chatId: notify.chat_id,
          phoneNumber: notify.phone_number || "",
          isGroup: !!notify.is_group,
          message: trimmed,
        });
        console.log(
          `[run-agent-task] WA notify dispatched=${ok} for task ${taskId}`,
        );
      } else {
        console.warn(
          `[run-agent-task] No automation found for WA notify on task ${taskId}`,
        );
      }
    } catch (e) {
      console.error(
        `[run-agent-task] WA notify failed for task ${taskId}:`,
        getErrorMessage(e),
      );
    }
  }
}
