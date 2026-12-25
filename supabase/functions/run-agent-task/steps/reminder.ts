import type { TablesUpdate } from "../../_shared/database.types.ts";
import { sendCarmenReplyViaActionStep } from "../../_shared/carmen.ts";
import { maybeAdvanceLane } from "../lane.ts";
import { resolveNotifyAutomation } from "../notify/automation.ts";
import { originatingNotifyIsValid } from "../notify/originating.ts";
import {
  requeueForRetry,
  respond,
  type TaskNotify,
  type TaskRun,
} from "../task-run.ts";

/**
 * WhatsApp reminders are delivery jobs, not open-ended AI tasks. The
 * originating chat (including a group chat id) is persisted when Carmen
 * creates the task. Deliver directly and only mark the task completed
 * after the provider action step confirms success.
 */
export async function deliverReminder(
  run: TaskRun,
  message: string,
  notify: TaskNotify,
): Promise<Response> {
  const { supabase, task } = run;
  if (!originatingNotifyIsValid(notify)) {
    return await requeueForRetry(
      run,
      "WhatsApp reminder missing originating chat_id — refusing to send to a live session",
    );
  }
  const tenantId = notify.tenant_id || task.tenant_id;
  const automationId = await resolveNotifyAutomation(
    supabase,
    notify,
    tenantId,
  );

  let sent = false;
  if (automationId && notify.chat_id) {
    sent = await sendCarmenReplyViaActionStep({
      supabase,
      automationId,
      tenantId,
      connectionUserId: notify.connection_user_id,
      chatId: notify.chat_id,
      phoneNumber: notify.phone_number || "",
      isGroup: !!notify.is_group,
      message: String(message).slice(0, 1500),
    });
  }

  if (!sent) {
    return await requeueForRetry(
      run,
      automationId
        ? "WhatsApp reminder provider did not confirm delivery"
        : "No Carmen automation found for WhatsApp reminder destination",
    );
  }

  await markReminderDelivered(run, message);
  return respond({
    success: true,
    delivered: true,
    destination: notify.is_group ? "group" : "private",
  });
}

/**
 * Closes a reminder whose message went out. A failed update is tried once more, since a task left
 * running is never picked up again; the message itself is not sent again.
 */
export async function markReminderDelivered(
  run: TaskRun,
  message: string,
  extra: { delivery_unknown?: boolean } = {},
): Promise<void> {
  const { supabase, task, taskId, checkpoint, runCount } = run;
  const deliveredAt = new Date().toISOString();
  async function close() {
    return await supabase
      .from("agent_tasks")
      .update({
        status: "completed",
        completed_at: deliveredAt,
        result: {
          ...checkpoint,
          delivered: true,
          delivered_at: deliveredAt,
          run_count: runCount,
          completed: true,
          final_output: message,
          ...extra,
        },
      } satisfies TablesUpdate<"agent_tasks">)
      .eq("id", taskId);
  }
  const first = await close();
  const { error } = first.error ? await close() : first;
  if (error) {
    console.error(
      `[run-agent-task] reminder ${taskId} sent but not closed: ${error.message}`,
    );
  }
  await maybeAdvanceLane(supabase, task);
}
