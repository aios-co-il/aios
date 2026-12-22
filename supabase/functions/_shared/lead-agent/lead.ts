import { resolveRecipient } from "../client-send/recipient.ts";
import type { DbClient } from "../supabase-clients.ts";

/** The columns of a LeadCard. */
export const LEAD_COLUMNS =
  "id, contact_name, company_name, phone, status, response_status, source, campaign_name, notes, created_at, agent_first_message_at, agent_follow_up_step, meeting_date, meeting_time, meeting_location, meeting_set_date, agent_meeting_reminder_for";

/** The lead card the agent works with; nothing else of the org is read for it. */
export type LeadCard = {
  id: string;
  contact_name: string | null;
  company_name: string;
  phone: string | null;
  status: string;
  response_status: string | null;
  source: string;
  campaign_name: string | null;
  notes: string | null;
  created_at: string;
  agent_first_message_at: string | null;
  /** The last timed follow-up (1 to 3) this lead is done with; 0 before any. */
  agent_follow_up_step: number;
  meeting_date: string | null;
  meeting_time: string | null;
  meeting_location: string | null;
  meeting_set_date: string | null;
  /** The meeting date the agent already reminded about. */
  agent_meeting_reminder_for: string | null;
};

/** The meeting on the card as one text, to tell whether anything about it changed. */
export function meetingKey(
  lead: Pick<LeadCard, "meeting_date" | "meeting_time" | "meeting_location">,
): string {
  return [lead.meeting_date, lead.meeting_time, lead.meeting_location]
    .map((part) => part ?? "")
    .join(" | ");
}

/**
 * The org's own open lead behind this phone, or null. The client send guard's resolver decides who
 * the phone is, so staff, clients and clients' contacts are never treated as leads. Throws when a
 * read fails.
 */
export async function findLeadByPhone(
  db: DbClient,
  tenantId: string,
  phone: string,
): Promise<LeadCard | null> {
  const recipient = await resolveRecipient(db, {
    tenantId,
    channel: "whatsapp",
    address: phone,
    groupId: null,
  });
  if (
    recipient?.kind !== "lead" ||
    recipient.senderStaff ||
    !recipient.leadId
  ) {
    return null;
  }
  // The resolver also sees related orgs' leads; this read keeps only this org's own.
  return await loadLead(db, tenantId, recipient.leadId);
}

/** One open (not archived) lead of the org, or null. */
export async function loadLead(
  db: DbClient,
  tenantId: string,
  leadId: string,
): Promise<LeadCard | null> {
  const { data, error } = await db
    .from("leads")
    .select(LEAD_COLUMNS)
    .eq("id", leadId)
    .eq("tenant_id", tenantId)
    .is("archived_at", null)
    .maybeSingle();
  if (error) {
    throw new Error(`lead agent: lead: ${error.message}`);
  }
  return data;
}
