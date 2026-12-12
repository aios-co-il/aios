import {
  formatTaskNotificationMessage,
  resolveTaskNotificationLinkTenantId,
} from "../../../_shared/task-notification-message.ts";
import type { TaskDelivery } from "./deliver.ts";
import { readLinkTenantSlug } from "./sender.ts";

/** The tenants a task notification's recipient, creator and task belong to. */
export type HomeTenants = Parameters<
  typeof resolveTaskNotificationLinkTenantId
>[0];

/**
 * The notification text, with the link to the recipient's home board (the
 * campaigner tenant), never Carmen/DMM just because she is the sender; the
 * fallback tenant is used only if the recipient has no home tenant.
 */
export async function composeTaskMessage(
  supabase: Parameters<typeof readLinkTenantSlug>[0],
  input: TaskDelivery,
  homeTenants: HomeTenants,
) {
  const { requestBody, notificationType, task, creator, recipient } = input;
  const { client, campaigner, salesPerson } = input.assignee;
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
  return { message, linkTenantId, recipientTenantSlug };
}
