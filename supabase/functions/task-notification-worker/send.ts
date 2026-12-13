// One notification: claim its marker, ask trigger-automation to send it, and
// give the claim back when nothing was delivered.
import { postTriggerAutomation } from "./post-trigger-automation.ts";
import type {
  Marker,
  NotificationType,
  TaskRow,
  WorkerClient,
} from "./task-row.ts";

/** Asks trigger-automation to send one notification and reads its answer. */
async function invokeNotification(
  task: TaskRow,
  triggerType: NotificationType,
) {
  const body = await postTriggerAutomation({
    trigger_type: triggerType,
    data: {
      task_id: task.id,
      title: task.title,
      tenant_id: task.tenant_id,
      campaigner_id: task.campaigner_id,
      sales_person_id: task.sales_person_id,
      created_by: task.created_by,
    },
  });
  if (body?.sent === true) {
    return { delivered: true, body };
  }
  if (body?.handled === true && body?.sent === false) {
    return { delivered: false, body };
  }
  if (body?.success === true) {
    const delivered =
      Array.isArray(body.results) &&
      body.results.some((result) => result?.success === true);
    return { delivered, body };
  }
  throw new Error(
    body?.reason || body?.error || "task notification was not handled",
  );
}

/** Puts the marker back to empty, only if this run's claim still holds it. */
async function releaseClaim(
  supabase: WorkerClient,
  task: TaskRow,
  marker: Marker,
  claimedAt: string,
) {
  await supabase
    .from("tasks")
    .update({ [marker]: null })
    .eq("id", task.id)
    .eq(marker, claimedAt);
}

/**
 * Claims the marker (only while it is empty) and sends the notification; an
 * undelivered or failed send releases the claim for the next run.
 */
export async function claimAndSend(
  supabase: WorkerClient,
  task: TaskRow,
  marker: Marker,
  triggerType: NotificationType,
) {
  const claimedAt = new Date().toISOString();
  const { data: claimed, error: claimError } = await supabase
    .from("tasks")
    .update({ [marker]: claimedAt })
    .eq("id", task.id)
    .is(marker, null)
    .select("id")
    .maybeSingle();

  if (claimError) {
    throw claimError;
  }
  if (!claimed) {
    return {
      task_id: task.id,
      trigger_type: triggerType,
      skipped: "already claimed",
    };
  }

  try {
    const result = await invokeNotification(task, triggerType);
    if (!result.delivered) {
      await releaseClaim(supabase, task, marker, claimedAt);
    }
    return {
      task_id: task.id,
      trigger_type: triggerType,
      sent: result.delivered,
      skipped: result.delivered
        ? undefined
        : result.body?.reason || "no notification channel configured",
      result: result.body,
    };
  } catch (error) {
    await releaseClaim(supabase, task, marker, claimedAt);
    throw error;
  }
}
