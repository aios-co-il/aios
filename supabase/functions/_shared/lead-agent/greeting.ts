import type { DbClient } from "../supabase-clients.ts";
import type { LeadAutomation } from "./automation.ts";
import { loadConversation } from "./conversation.ts";
import { findLeadByPhone, type LeadCard } from "./lead.ts";

const HOUR_MS = 60 * 60_000;

/** A lead older than this is an import or a late sync, not someone waiting for an answer. */
export const NEW_LEAD_MS = 24 * HOUR_MS;

/** First messages per org an hour: a burst of leads must not get the line blocked by WhatsApp. */
export const MAX_FIRST_MESSAGES_HOUR = 30;

/** How a new lead's first message ended. `off`: the org has no sales agent that writes first. */
export type FirstMessageResult =
  | "off"
  | "sent"
  | "queued"
  | "failed"
  | "not_an_open_lead"
  | "old_lead"
  | "already_greeted"
  | "already_talking"
  | "hourly_limit";

/** One first message, ready to go. */
export type Greeting = {
  db: DbClient;
  tenantId: string;
  automation: LeadAutomation;
  lead: LeadCard;
  phone: string;
  message: string;
  fetchImpl: typeof fetch;
};

/** The org's text with {{name}} as the lead's first name; without a name the placeholder goes. */
export function firstMessageText(
  template: string,
  contactName: string | null,
): string {
  const firstName = contactName?.trim().split(/\s+/)[0] ?? "";
  return firstName
    ? template.replace(/\{\{\s*name\s*\}\}/g, () => firstName)
    : template.replace(/ ?\{\{\s*name\s*\}\}/g, "").trim();
}

/** Why this lead gets no first message, or null when it should. */
export async function skipReason(
  greeting: Greeting,
  now: number,
): Promise<FirstMessageResult | null> {
  const { db, tenantId, automation, lead, phone } = greeting;
  if (lead.agent_first_message_at) {
    return "already_greeted";
  }
  if (now - Date.parse(lead.created_at) > NEW_LEAD_MS) {
    return "old_lead";
  }
  // Staff, clients and their contacts can fill a form too; none of them is greeted as a lead.
  if (!(await findLeadByPhone(db, tenantId, phone))) {
    return "not_an_open_lead";
  }
  const { turns } = await loadConversation(
    db,
    { tenantId, integrationId: automation.line.id, phone },
    now,
  );
  if (turns.length > 0) {
    return "already_talking";
  }
  const { count, error } = await db
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .gte("agent_first_message_at", new Date(now - HOUR_MS).toISOString());
  if (error) {
    throw new Error(`lead agent: hourly count: ${error.message}`);
  }
  return (count ?? 0) >= MAX_FIRST_MESSAGES_HOUR ? "hourly_limit" : null;
}
