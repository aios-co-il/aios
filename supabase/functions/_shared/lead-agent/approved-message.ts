import type { Json } from "../database.types.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { WaSendOutcome } from "../whatsapp/send-result.ts";
import { findLeadAutomations } from "./automation.ts";
import { findLeadByPhone, meetingKey } from "./lead.ts";
import { sendToLead } from "./send.ts";

/**
 * Sends a lead the message a person approved (a send_lead_message row), as the agent itself would:
 * from the org's own line, recorded in the lead's chat so the next answer knows it was said. The
 * row can be a day old, so the agent, its line and the lead are read again by the row's org.
 */
export async function sendApprovedMessage(
  db: DbClient,
  tenantId: string,
  toolInput: Json,
  fetchImpl: typeof fetch = fetch,
): Promise<Pick<WaSendOutcome, "sent" | "error">> {
  const draft = readDraft(toolInput);
  if (!draft) {
    return refused("invalid_lead_message");
  }
  const [automation] = await findLeadAutomations(
    db,
    tenantId,
    draft.integrationId,
  );
  if (!automation) {
    return refused("lead_agent_is_off");
  }
  const lead = await findLeadByPhone(db, tenantId, draft.phone);
  if (lead?.id !== draft.leadId) {
    return refused("not_an_open_lead");
  }
  if (draft.meeting !== null && draft.meeting !== meetingKey(lead)) {
    return refused("meeting_changed");
  }
  return await sendToLead({
    db,
    tenantId,
    line: automation.line,
    leadId: draft.leadId,
    phone: draft.phone,
    message: draft.message,
    fetchImpl,
  });
}

function refused(error: string) {
  return { sent: false, error };
}

/** The queued message's fields, or null when one is missing. */
function readDraft(input: Json) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const { lead_id, integration_id, phone, message, meeting } = input;
  return typeof lead_id === "string" &&
    typeof integration_id === "string" &&
    typeof phone === "string" &&
    typeof message === "string"
    ? {
        leadId: lead_id,
        integrationId: integration_id,
        phone,
        message,
        // Only a meeting reminder names one.
        meeting: typeof meeting === "string" ? meeting : null,
      }
    : null;
}
