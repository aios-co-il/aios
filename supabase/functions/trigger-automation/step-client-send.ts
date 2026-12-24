import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  recordAutomationClientSend,
  type AutomationClientSend,
  type AutomationClientSendOutcome,
} from "../_shared/client-card/system-send.ts";
import {
  findAutomationClientRecipient,
  recipientContactIds,
  type StepPayload,
} from "./client-recipient.ts";
import { type LeadSendOutcome, recordAutomationLeadSend } from "./lead-send.ts";

/**
 * Records a Green API / Manus step's send on the client card when it reached a
 * client: a group of one client, or the phone of a client named by the trigger
 * payload, the resolved contact or the step's contact_lookup recipients. A send
 * that did not is stored in the lead's chat history when it reached a lead.
 */
export async function recordAutomationStepSend(
  db: Pick<DbClient, "from" | "rpc">,
  send: Omit<AutomationClientSend, "findClientRecipient" | "sendKind"> & {
    data: StepPayload;
    contact?: { id?: unknown } | null;
    recipients?: unknown;
  },
): Promise<AutomationClientSendOutcome | LeadSendOutcome> {
  const { data, contact, recipients, ...rest } = send;
  const candidateClientIds = [
    ...recipientContactIds(recipients, "client"),
    contact?.id,
    data?.client_id,
    data?.id,
  ];
  const outcome = await recordAutomationClientSend(db, {
    ...rest,
    findClientRecipient: () =>
      findAutomationClientRecipient(db, {
        tenantId: send.tenantId,
        destination: send.chatId,
        candidateClientIds,
      }),
  });
  // "failed" may still have reached a client, so it is not retried as a lead.
  if (outcome === "recorded" || outcome === "failed") {
    return outcome;
  }
  const leadOutcome = await recordAutomationLeadSend(db, {
    ...rest,
    candidateLeadIds: [
      ...recipientContactIds(recipients, "lead"),
      data?.lead_id,
      data?.id,
      contact?.id,
    ],
  });
  return leadOutcome === "recorded" || leadOutcome === "failed"
    ? leadOutcome
    : outcome;
}
