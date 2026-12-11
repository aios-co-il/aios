import { sendCarmenReplyViaActionStep } from "../../../_shared/carmen.ts";
import {
  claimTaskNotificationDelivery,
  releaseTaskNotificationDelivery,
} from "../../../_shared/task-notification-dedupe.ts";
import {
  formatTaskNotificationMessage,
  resolveTaskNotificationLinkTenantId,
  resolveTaskNotificationSenderTenantIds,
} from "../../../_shared/task-notification-message.ts";
import type { TaskAssignee } from "./assignee.ts";
import type { TaskCreator } from "./creator.ts";
import { deliveryRecipientKey, type TaskRecipient } from "./recipient.ts";
import { readLinkTenantSlug, resolveTaskSender } from "./sender.ts";

/** A task notification with its recipient chosen, ready to deliver. */
export type TaskDelivery = {
  requestBody: any;
  notificationType: string;
  task: any;
  overrideCampaignerId: string;
  assignee: TaskAssignee;
  creator: TaskCreator;
  notifyCreator: boolean;
  notificationTenantId: string;
  recipient: TaskRecipient;
};

/**
 * Claims the delivery, picks the Carmen line (the recipient's home tenant
 * first), and sends the message; the claim is given back when no line is
 * found or the send fails.
 */
export async function deliverTaskNotification(
  supabase: any,
  input: TaskDelivery,
) {
  const {
    requestBody,
    notificationType,
    task,
    overrideCampaignerId,
    creator,
    notifyCreator,
    notificationTenantId,
    recipient,
  } = input;
  const { client, campaigner, salesPerson } = input.assignee;
  const delivery = {
    taskId: task.id,
    notificationType,
    recipientKey: deliveryRecipientKey(
      notifyCreator,
      notificationType,
      requestBody,
      task,
      overrideCampaignerId,
      campaigner,
    ),
  };
  if (
    (await claimTaskNotificationDelivery(supabase, delivery)) === "duplicate"
  ) {
    return {
      handled: true,
      sent: false,
      reason: "duplicate task notification suppressed",
      task_id: task.id,
      notification_type: notificationType,
    };
  }

  const homeTenants = {
    notifyCreator,
    creatorHomeTenantId: creator.homeTenantId,
    campaignerTenantId: campaigner?.tenant_id || null,
    salesPersonTenantId: salesPerson?.tenant_id || null,
    fallbackTenantId: notificationTenantId,
  };
  // Carmen sender = the recipient's own tenant line whenever that tenant runs an
  // active Carmen flow, with the client/task tenant as fallback. Routing purely by
  // the client tenant made a Marketing Captain teammate hear about his own task
  // from the DMM Carmen number, which reads as "nothing was sent".
  const resolved = await resolveTaskSender(
    supabase,
    resolveTaskNotificationSenderTenantIds(homeTenants),
    notificationTenantId,
  );
  if (!("sender" in resolved)) {
    await releaseTaskNotificationDelivery(supabase, delivery);
    if (resolved.reason === "tenant Carmen flow is inactive") {
      return {
        handled: true,
        sent: false,
        reason: resolved.reason,
        tenant_id: notificationTenantId,
      };
    }
    // Let the regular task_assigned automation path handle tenants that do not
    // use a Carmen WhatsApp flow.
    return { handled: false };
  }
  const { sender } = resolved;

  // Link tenant = recipient's home board (campaigner tenant), never Carmen/DMM
  // just because she is the sender. Fallback only if the recipient has no home tenant.
  const linkTenantId = resolveTaskNotificationLinkTenantId(homeTenants);
  const recipientTenantSlug = await readLinkTenantSlug(supabase, linkTenantId);
  const message = formatTaskNotificationMessage(
    notificationType,
    task,
    client?.name || "משימה כללית",
    campaigner?.full_name || salesPerson?.full_name || "",
    recipient.full_name,
    creator.name,
    recipientTenantSlug,
    {
      updateContent: requestBody?.data?.update_content,
      updaterName: requestBody?.data?.updater_name,
    },
  );
  const sent = await sendCarmenReplyViaActionStep({
    supabase,
    automationId: sender.carmenStep.automation_id,
    tenantId: sender.tenantId,
    connectionUserId: sender.integration.user_id,
    chatId: `${String(recipient.phone).replace(/\D/g, "")}@c.us`,
    phoneNumber: recipient.phone,
    isGroup: false,
    message,
    sendKind: "staff_alert",
  });
  if (!sent) {
    await releaseTaskNotificationDelivery(supabase, delivery);
  }

  const outcome = {
    task_id: task.id,
    client_id: client?.id || null,
    tenant_id: notificationTenantId,
    sender_tenant_id: sender.tenantId,
    link_tenant_id: linkTenantId,
    recipient_tenant_slug: recipientTenantSlug,
    campaigner_id: campaigner?.id || null,
    recipient_id: recipient.id,
  };
  console.log("[task-notification-carmen]", {
    notification_type: notificationType,
    ...outcome,
    sent,
  });
  return {
    handled: true,
    sent,
    task_id: task.id,
    notification_type: notificationType,
    ...outcome,
  };
}
