import { getErrorMessage } from "../../_shared/errors/error-message.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Tables } from "../../_shared/database.types.ts";
import type { TaskNotify } from "../task-run.ts";
import { originatingNotifyIsValid } from "../notify/originating.ts";
import { getBatchResults } from "../../_shared/subagent.ts";
import { sendCarmenReplyViaActionStep } from "../../_shared/carmen.ts";
import { resolveNotifyAutomation } from "../notify/automation.ts";
import { buildBatchReport } from "./report.ts";

// When a delegate_parallel subtask reaches a terminal state (completed OR failed),
// send exactly ONE aggregated WhatsApp report — but only once the WHOLE batch is
// done, and only once. The insert into agent_batch_reports is the atomic claim
// (PK batch_id), so concurrent finishers can't double-send. Best-effort.
export async function maybeSendBatchReport(
  supabase: SupabaseClient,
  task: Pick<Tables<"agent_tasks">, "batch_id">,
  preservedNotify: TaskNotify | null,
): Promise<void> {
  if (
    !preservedNotify ||
    preservedNotify.surface !== "whatsapp" ||
    !task?.batch_id
  ) {
    return;
  }
  if (!originatingNotifyIsValid(preservedNotify)) {
    console.error(
      "[run-agent-task] refusing batch WA report — notify is not pinned to a valid originating chat",
      {
        chat_id: preservedNotify?.chat_id,
        is_group: preservedNotify?.is_group,
      },
    );
    return;
  }
  try {
    const batch = await getBatchResults(
      supabase,
      preservedNotify.tenant_id,
      task.batch_id,
    );
    if (!batch.all_done) {
      return;
    } // not the finisher — the last subtask sends
    const { error: claimErr } = await supabase
      .from("agent_batch_reports")
      .insert({ batch_id: task.batch_id });
    if (claimErr) {
      console.log(
        `[run-agent-task] WA batch report already claimed for batch ${task.batch_id}`,
      );
      return;
    }
    const automationId = await resolveNotifyAutomation(
      supabase,
      preservedNotify,
      preservedNotify.tenant_id,
    );
    if (!automationId) {
      console.warn(
        `[run-agent-task] No automation found for WA batch report on batch ${task.batch_id}`,
      );
      return;
    }
    const ok = await sendCarmenReplyViaActionStep({
      supabase,
      automationId,
      tenantId: preservedNotify.tenant_id,
      connectionUserId: preservedNotify.connection_user_id,
      chatId: preservedNotify.chat_id,
      phoneNumber: preservedNotify.phone_number || "",
      isGroup: !!preservedNotify.is_group,
      message: buildBatchReport(batch),
    });
    console.log(
      `[run-agent-task] WA batch report dispatched=${ok} for batch ${task.batch_id} (${batch.total} tasks)`,
    );
  } catch (e) {
    console.error(
      `[run-agent-task] WA batch report failed for batch ${task?.batch_id}:`,
      getErrorMessage(e),
    );
  }
}
