import {
  type OwnChat,
  ownClaudeChat,
} from "../../_shared/claude-byo/own-chat.ts";
import { isOwnReminder } from "../../_shared/claude-byo/reminder-proof.ts";
import { sendOwnChatVoiceNote } from "../../_shared/claude-byo/voice-note.ts";
import { postManusWaSend } from "../../_shared/whatsapp/manus-send.ts";
import {
  requeueForRetry,
  respond,
  type TaskNotify,
  type TaskRun,
} from "../task-run.ts";
import { markReminderDelivered } from "./reminder.ts";

/** Runs of one reminder before it is given up, so a dead line is not retried every minute. */
const MAX_RUNS = 5;

/**
 * A reminder a person asked their own Claude for: it goes to the chat they asked from, and only
 * while the stored task carries AIOS's proof of person, chat and text (reminder-proof.ts)
 * and that chat is still on their own connection.
 */
export async function deliverOwnClaudeReminder(
  run: TaskRun,
  message: string,
  notify: TaskNotify,
): Promise<Response> {
  const { task } = run;
  const userId = task.created_by;
  const chatId = notify.chat_id;
  const reminder = {
    tenantId: task.tenant_id,
    userId: userId ?? "",
    chatId,
    message,
  };
  if (
    !userId ||
    !chatId ||
    !message ||
    !(await isOwnReminder(reminder, notify.proof))
  ) {
    return await giveUp(
      run,
      "the stored reminder was changed after it was saved",
    );
  }
  let chat: OwnChat | null;
  try {
    chat = await ownClaudeChat(
      run.supabase,
      task.tenant_id,
      userId,
      chatId.split("@")[0],
    );
  } catch (error) {
    return await retryOrGiveUp(
      run,
      `chat lookup failed: ${(error as Error).message}`,
    );
  }
  if (!chat) {
    return await giveUp(run, "the person has no active WhatsApp chat");
  }

  const text = message.slice(0, 1500);
  const outcome = await postManusWaSend("staff_alert", {
    integrationId: chat.integrationId,
    tenantId: task.tenant_id,
    phoneNumber: chat.phone,
    senderUserId: userId,
    message: text,
  });
  // delivery_unknown may have arrived, so it is never sent again.
  if (outcome.status === "failed" || outcome.status === "blocked_staging") {
    const reason = `own Claude reminder not sent: ${outcome.httpStatus ?? "-"} ${outcome.error ?? ""}`;
    return outcome.status === "failed"
      ? await retryOrGiveUp(run, reason)
      : await giveUp(run, reason);
  }

  // Recorded before the voice note, which may be slow: the text already went out.
  await markReminderDelivered(run, message, {
    ...(outcome.status === "delivery_unknown" && { delivery_unknown: true }),
  });
  if (chat.spoken) {
    await speakReminder(task.tenant_id, chat, text);
  }
  return respond({ success: true, delivered: true, destination: "own_claude" });
}

/** Another run in a minute, up to MAX_RUNS; a repeating reminder waits for its next time. */
async function retryOrGiveUp(run: TaskRun, reason: string): Promise<Response> {
  return run.runCount < MAX_RUNS
    ? await requeueForRetry(run, reason)
    : await giveUp(run, reason);
}

/** The spoken copy; the written reminder already arrived, so a failure is only logged. */
async function speakReminder(
  tenantId: string,
  chat: OwnChat,
  text: string,
): Promise<void> {
  try {
    const { integrationId, phone } = chat;
    await sendOwnChatVoiceNote({ tenantId, integrationId, phone }, text);
  } catch (error) {
    console.error("[run-agent-task] reminder voice note failed", error);
  }
}

/** Ends the run as failed with the reason on the task; a repeating reminder tries at its next time. */
async function giveUp(run: TaskRun, reason: string): Promise<Response> {
  console.error(`[run-agent-task] reminder ${run.taskId}: ${reason}`);
  const { error } = await run.supabase
    .from("agent_tasks")
    .update({
      status: "failed",
      completed_at: new Date().toISOString(),
      result: { ...run.checkpoint, error: reason, run_count: run.runCount },
    })
    .eq("id", run.taskId)
    .eq("tenant_id", run.task.tenant_id);
  if (error) {
    console.error(
      `[run-agent-task] reminder ${run.taskId} not marked failed: ${error.message}`,
    );
  }
  return respond({ success: false, error: reason }, 422);
}
