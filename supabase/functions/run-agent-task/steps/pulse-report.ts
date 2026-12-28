import type { TablesUpdate } from "../../_shared/database.types.ts";
import { getErrorMessage } from "../../_shared/errors/error-message.ts";
import { loadPulseReportWriter } from "../pulse-report/messages.ts";
import {
  loadPulseReportRecipients,
  type PulseReportRecipient,
} from "../pulse-report/recipients.ts";
import type { PulseReportJob } from "../pulse-report/types.ts";
import { respond, type TaskRun } from "../task-run.ts";

/**
 * Sends the saved campaign pulse on WhatsApp to the people the task lists,
 * with no AI call. The task completes only when WhatsApp confirmed every
 * message. A failed run isn't retried by itself: a retry would message again
 * whoever already got it.
 */
export async function deliverPulseReport(
  run: TaskRun,
  job: PulseReportJob,
): Promise<Response> {
  const sent: Array<string> = [];
  const failed: Array<string> = [];
  try {
    const { supabase, task } = run;
    const { recipients, refused } = await loadPulseReportRecipients(
      supabase,
      task.tenant_id,
      job,
    );
    failed.push(...refused.map((who) => `${who}: not allowed or not active`));
    const write = await loadPulseReportWriter(supabase, task.tenant_id);
    for (const recipient of recipients) {
      const problem = await sendReport(run, recipient, write(recipient));
      if (problem) {
        failed.push(`${recipient.name}: ${problem}`);
      } else {
        sent.push(recipient.name);
      }
    }
    if (!recipients.length && !refused.length) {
      failed.push("no recipients");
    }
  } catch (error) {
    failed.push(getErrorMessage(error));
  }
  return await closePulseReport(run, sent, failed);
}

/** Sends one report; the reason when it did not go out, else null. */
async function sendReport(
  { supabase, task }: TaskRun,
  recipient: PulseReportRecipient,
  message: string | null,
): Promise<string | null> {
  if (!message) {
    return "no pulse from the last day";
  }
  if (!recipient.phone) {
    return "no phone";
  }
  const { data, error } = await supabase.functions.invoke("claude-notify", {
    body: { tenant_id: task.tenant_id, message, chat_id: recipient.phone },
  });
  if (error) {
    return getErrorMessage(error);
  }
  return data?.sent === true ? null : String(data?.status ?? "not confirmed");
}

/** Records who got the report and who didn't, and why. */
async function closePulseReport(
  { supabase, taskId, checkpoint, runCount }: TaskRun,
  sent: Array<string>,
  failed: Array<string>,
): Promise<Response> {
  const success = failed.length === 0;
  const { error } = await supabase
    .from("agent_tasks")
    .update({
      status: success ? "completed" : "failed",
      completed_at: new Date().toISOString(),
      result: {
        ...checkpoint,
        run_count: runCount,
        completed: success,
        final_output: `דוח דופק נשלח אל: ${sent.join(", ") || "אף אחד"}`,
        ...(success ? {} : { error: failed.join("; ") }),
      },
    } satisfies TablesUpdate<"agent_tasks">)
    .eq("id", taskId);
  if (error) {
    console.error(
      `[run-agent-task] pulse report ${taskId} not closed: ${error.message}`,
    );
  }
  if (!success) {
    console.error(
      `[run-agent-task] pulse report ${taskId}: ${sent.length} sent, ${failed.length} not`,
    );
  }
  return respond({ success, sent: sent.length, failed: failed.length });
}
