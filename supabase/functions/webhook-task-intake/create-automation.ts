import type { TaskLinks } from "./name-lookups.ts";
import type { TaskPayload } from "./task-payload.ts";
import { postAutomationTrigger } from "./trigger-automation.ts";

/** Fire inbound_webhook_task for a new task; failures are only logged. */
export async function triggerInboundTask(
  // deno-lint-ignore no-explicit-any
  task: any,
  payload: TaskPayload,
  links: TaskLinks,
  agencyId: string | null,
  tenantId: string,
): Promise<void> {
  try {
    const automationResponse = await postAutomationTrigger(
      "inbound_webhook_task",
      {
        id: task.id,
        task_id: task.id,
        title: task.title,
        notes: task.notes,
        due_date: task.due_date,
        due_time: task.due_time,
        priority: task.priority,
        status: task.status,
        campaigner_id: links.campaignerId,
        campaigner_name: payload.campaigner_name,
        client_id: links.clientId,
        client_name: payload.client_name,
        lead_id: links.leadId,
        lead_name: payload.lead_name,
        sales_person_id: links.salesPersonId,
        sales_person_name: payload.sales_person_name,
        agency_id: agencyId,
      },
      tenantId,
    );

    if (automationResponse.ok) {
      await automationResponse.json();
    } else {
      console.error(
        "⚠️ Failed to trigger inbound_webhook_task automation:",
        await automationResponse.text(),
      );
    }
  } catch (automationError) {
    console.error(
      "⚠️ Error triggering inbound_webhook_task automation:",
      automationError,
    );
  }
}
