// A stored WhatsApp message is handed to trigger-automation, once per tenant
// (claimAutomationDispatch), without waiting for the automations to run.
import {
  claimAutomationDispatch,
  type AutomationDispatch,
} from "./automation-dispatch.ts";

/** The trigger a WhatsApp message fires (run-caller.test.ts finds its senders). */
type WhatsAppMessageTrigger = "whatsapp_message_received";

export type AutomationPayload = {
  trigger_type: WhatsAppMessageTrigger;
  tenant_id: string;
  data: Record<string, unknown>;
};

/** Starts trigger-automation for the message when this call claims it. */
export async function dispatchAutomation(
  automationDispatch: AutomationDispatch,
  automationPayload: AutomationPayload,
  failureLog: string,
): Promise<void> {
  const triggerUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/trigger-automation`;
  if (await claimAutomationDispatch(automationDispatch)) {
    fetch(triggerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify(automationPayload),
    }).catch((err) => console.error(failureLog, err));
  }
}
