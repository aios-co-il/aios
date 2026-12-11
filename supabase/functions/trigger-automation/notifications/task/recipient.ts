import {
  taskNotificationRecipientKey,
  taskUpdateEventKey,
} from "../../../_shared/task-notification-dedupe.ts";
import type { TaskAssignee } from "./assignee.ts";
import type { TaskCreator } from "./creator.ts";

/** The person a task notification goes to. */
export type TaskRecipient = {
  id: string | null;
  full_name: string;
  phone: string;
};

const CREATOR_NOTIFICATIONS = [
  "task_high_priority_reminder_sent",
  "task_completed",
  "task_overdue_sent",
];

/** Reminders, completions and overdue notices go to the creator; the rest to the assignee. */
export function notifiesCreator(notificationType: string): boolean {
  return CREATOR_NOTIFICATIONS.includes(notificationType);
}

/** The creator, or the active campaigner, or the active sales person, with a phone. */
export function pickTaskRecipient(
  notifyCreator: boolean,
  task: any,
  creator: TaskCreator,
  assignee: TaskAssignee,
): TaskRecipient | null {
  const { campaigner, salesPerson } = assignee;
  if (notifyCreator) {
    return creator.phone
      ? {
          id: creator.profile?.id || task.created_by,
          full_name: creator.name,
          phone: creator.phone,
        }
      : null;
  }
  if (campaigner?.active && campaigner?.phone) {
    return {
      id: campaigner.id,
      full_name: String(campaigner.full_name || ""),
      phone: String(campaigner.phone),
    };
  }
  if (salesPerson?.active && salesPerson?.phone) {
    return {
      id: salesPerson.id,
      full_name: String(salesPerson.full_name || ""),
      phone: String(salesPerson.phone),
    };
  }
  return null;
}

/** The dedupe key of one delivery: the creator, or the assignee and update. */
export function deliveryRecipientKey(
  notifyCreator: boolean,
  notificationType: string,
  requestBody: any,
  task: any,
  overrideCampaignerId: string,
  campaigner: any,
): string {
  return notifyCreator
    ? `creator:${task.created_by || ""}`
    : taskNotificationRecipientKey({
        notifyCampaignerId: overrideCampaignerId,
        campaignerId: campaigner?.id || task.campaigner_id,
        salesPersonId: task.sales_person_id,
        eventKey:
          notificationType === "task_update_added"
            ? taskUpdateEventKey(
                String(requestBody?.data?.update_content || ""),
              )
            : null,
      });
}
