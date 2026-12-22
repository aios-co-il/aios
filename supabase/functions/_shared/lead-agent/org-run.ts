import type { DbClient } from "../supabase-clients.ts";
import { toGatewayPhone } from "../telephony/phone.ts";
import type { LeadAutomation } from "./automation.ts";
import type { Delivery } from "./deliver.ts";
import { findLeadByPhone, type LeadCard } from "./lead.ts";

/** What one org's timed messages share in one run. */
export type OrgRun = {
  db: DbClient;
  tenantId: string;
  automation: LeadAutomation;
  needsApproval: boolean;
  /** Response statuses that mean "not relevant" in this org. */
  notRelevant: Array<string>;
  fetchImpl: typeof fetch;
  now: number;
};

/** Whom the message goes to, or null when the phone is no longer this open lead's own. */
export async function deliveryTo(
  run: OrgRun,
  card: LeadCard,
): Promise<Omit<Delivery, "message"> | null> {
  const lead = card.phone
    ? await findLeadByPhone(run.db, run.tenantId, card.phone)
    : null;
  if (!lead?.phone || lead.id !== card.id) {
    return null;
  }
  const { db, tenantId, automation, fetchImpl } = run;
  const phone = toGatewayPhone(lead.phone);
  return { db, tenantId, automation, lead, phone, fetchImpl };
}

/** Did a person mark the lead as not relevant? */
export function isNotRelevant(run: OrgRun, lead: LeadCard): boolean {
  return run.notRelevant.includes(lead.response_status ?? "");
}
