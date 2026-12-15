import { TASK_NOTIFICATION_TYPES } from "../../notification-types.ts";
import { readTaskAssignee } from "./assignee.ts";
import { checkCollaboratorAdded, readTaskCreator } from "./creator.ts";
import { deliverTaskNotification } from "./deliver.ts";
import { fanOutTaskUpdate } from "./peer-update.ts";
import { notifiesCreator, pickTaskRecipient } from "./recipient.ts";

/**
 * Sends a task notification from a tenant's Carmen line to the task's
 * assignee or creator, once per recipient and event. `handled: false` hands
 * the request to the generic automations (tenants without a Carmen flow).
 */
export async function sendTaskNotificationFromTenantCarmen(
  supabase: any,
  requestBody: any,
): Promise<any> {
  const taskId = String(requestBody?.data?.task_id || "").trim();
  if (!taskId) {
    return { handled: false };
  }
  const notificationType = String(requestBody?.trigger_type || "");
  if (!TASK_NOTIFICATION_TYPES.has(notificationType)) {
    return { handled: false };
  }
  const task = await readTask(supabase, taskId);
  if (!task) {
    return { handled: true, sent: false, reason: "task not found" };
  }
  const overrideCampaignerId = String(
    requestBody?.data?.notify_campaigner_id || "",
  ).trim();
  if (notificationType === "task_update_added" && !overrideCampaignerId) {
    return await fanOutTaskUpdate(
      supabase,
      requestBody,
      task,
      notificationType,
      sendTaskNotificationFromTenantCarmen,
    );
  }

  const assignee = await readTaskAssignee(supabase, task, overrideCampaignerId);
  const notificationTenantId = assignee.client?.tenant_id || task.tenant_id;
  if (!notificationTenantId) {
    return { handled: true, sent: false, reason: "task tenant is missing" };
  }
  const creator = await readTaskCreator(supabase, task.created_by);
  if (notificationType === "task_collaborator_added") {
    const refusal = await checkCollaboratorAdded(
      supabase,
      requestBody,
      task,
      overrideCampaignerId,
      creator,
    );
    if (refusal) {
      return refusal;
    }
  }

  const notifyCreator = notifiesCreator(notificationType);
  if (notifyCreator && !task.created_by) {
    return {
      handled: true,
      sent: false,
      reason: "task creator is missing",
      tenant_id: notificationTenantId,
    };
  }
  const recipient = pickTaskRecipient(notifyCreator, task, creator, assignee);
  if (!recipient) {
    return {
      handled: true,
      sent: false,
      reason: notifyCreator
        ? "task creator phone is missing"
        : "assignee is missing, inactive, or has no phone",
      tenant_id: notificationTenantId,
      campaigner_id: assignee.campaignerId,
      sales_person_id: task.sales_person_id,
    };
  }

  return await deliverTaskNotification(supabase, {
    requestBody,
    notificationType,
    task,
    overrideCampaignerId,
    assignee,
    creator,
    notifyCreator,
    notificationTenantId,
    recipient,
  });
}

/** The task the notification is about; a read error throws. */
async function readTask(supabase: any, taskId: string) {
  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .select(
      "id, title, notes, due_date, due_time, client_id, campaigner_id, sales_person_id, tenant_id, created_by, priority, status",
    )
    .eq("id", taskId)
    .maybeSingle();
  if (taskError) {
    throw taskError;
  }
  return task;
}
