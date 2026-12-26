// A gateway (manus_wa) step's message to a lead is stored in the lead's chat
// history: the gateway sends no webhook echo for messages sent through its API,
// so nothing else would store it. Green API echoes every send, so its lead
// messages are stored by green-api-webhook. Nothing here throws: the message
// has already gone out.
import {
  type AutomationClientSend,
  automationChatRow,
} from "../_shared/client-card/system-send.ts";
import { isGroupChatId } from "../_shared/carmen-session-identity.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  automationCandidateIds,
  matchContactByPhone,
} from "./client-recipient.ts";

/** What became of a sent message in the lead's chat history. */
export type LeadSendOutcome = "recorded" | "skipped" | "not_lead" | "failed";

/**
 * Stores a gateway send in the chat history of the candidate lead whose phone
 * it went to. Unlike the client-card row it needs no connection owner: a line
 * may belong to the org and not to a user.
 */
export async function recordAutomationLeadSend(
  db: Pick<DbClient, "from">,
  send: AutomationClientSend & { candidateLeadIds: Array<unknown> },
): Promise<LeadSendOutcome> {
  if (
    send.provider !== "manus_wa" ||
    !send.tenantId ||
    isGroupChatId(send.chatId)
  ) {
    return "skipped";
  }
  try {
    const leadId = await findLeadRecipient(db, send);
    if (!leadId) {
      return "not_lead";
    }
    const row = automationChatRow(send, { clientId: null, groupId: null });
    const { error } = await db
      .from("chat_messages")
      .insert({ ...row, lead_id: leadId });
    if (error) {
      throw error;
    }
    return "recorded";
  } catch (error) {
    console.error("[trigger-automation] lead send not recorded", {
      tenantId: send.tenantId,
      error,
    });
    return "failed";
  }
}

/** The candidate lead of the tenant whose phone is the destination, or null. */
async function findLeadRecipient(
  db: Pick<DbClient, "from">,
  send: { tenantId: string; chatId: string; candidateLeadIds: Array<unknown> },
): Promise<string | null> {
  const ids = automationCandidateIds(send.candidateLeadIds);
  if (ids.length === 0) {
    return null;
  }
  const { data, error } = await db
    .from("leads")
    .select("id, phone")
    .eq("tenant_id", send.tenantId)
    .in("id", ids);
  if (error) {
    throw error;
  }
  return matchContactByPhone(send.chatId, data);
}
