import type { Json } from "../database.types.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { WaSendOutcome } from "../whatsapp/send-result.ts";
import { findLeadAutomations } from "./automation.ts";
import { loadMessages } from "./conversation.ts";
import {
  cardAllowsFollowUp,
  isNotRelevant,
  loadOrgRules,
  someoneWrote,
} from "./eligibility.ts";
import { findLeadByPhone, meetingKey, type LeadCard } from "./lead.ts";
import { isSendingHour } from "./schedule.ts";
import { sendToLead } from "./send.ts";

/** Approved at night or on Shabbat: the message can be approved again in sending hours. */
export const OUTSIDE_SENDING_HOURS = "outside_sending_hours";

/**
 * Sends a lead the message a person approved (a send_lead_message row), as the agent itself would:
 * from the org's own line, recorded in the lead's chat so the next answer knows it was said. The
 * row can be a day old, so the agent, its line and the lead are read again by the row's org, and a
 * message the agent started itself is refused once what stops it from being written has happened.
 */
export async function sendApprovedMessage(
  db: DbClient,
  tenantId: string,
  toolInput: Json,
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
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
  const reason = await outdated(db, tenantId, draft, lead, now);
  if (reason) {
    return refused(reason);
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

type Draft = NonNullable<ReturnType<typeof readDraft>>;

/** Why this draft should no longer go out, or null. A reply is the approver's call. */
async function outdated(
  db: DbClient,
  tenantId: string,
  draft: Draft,
  lead: LeadCard,
  now: number,
): Promise<string | null> {
  const isTimed = draft.kind === "follow_up" || draft.kind === "meeting";
  if (isTimed) {
    const rules = await loadOrgRules(db, tenantId);
    if (draft.kind === "meeting") {
      if (draft.meeting !== meetingKey(lead)) {
        return "meeting_changed";
      }
      if (isNotRelevant(rules, lead)) {
        return "lead_not_relevant";
      }
    } else if (!cardAllowsFollowUp(rules, lead)) {
      return "lead_moved_on";
    }
  }
  if (draft.kind === "follow_up" || draft.kind === "first") {
    const { integrationId, phone } = draft;
    const chat = { tenantId, integrationId, phone };
    if (someoneWrote(await loadMessages(db, chat, now))) {
      return "conversation_started";
    }
  }
  return isTimed && !isSendingHour(now) ? OUTSIDE_SENDING_HOURS : null;
}

function refused(error: string) {
  return { sent: false, error };
}

/** The queued message's fields, or null when one is missing. */
function readDraft(input: Json) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const { lead_id, integration_id, phone, message, meeting, kind } = input;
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
        kind,
      }
    : null;
}
