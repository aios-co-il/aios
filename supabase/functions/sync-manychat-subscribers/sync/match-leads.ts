import type { Db } from "../db.ts";
import { subscriberCandidates } from "./match.ts";
import type { SubscribersMap } from "./subscribers.ts";

type SyncLead = {
  id: string;
  company_name: string | null;
  phone: string | null;
  tenant_id: string;
};

/** Sets the first subscriber found by phone on the lead (one try, unlike clients); true when it saved. */
async function linkLead(
  db: Db,
  lead: SyncLead & { phone: string },
  subscribersMap: SubscribersMap,
): Promise<boolean> {
  for (const subscriber of subscriberCandidates(lead.phone, subscribersMap)) {
    const { error: updateError } = await db
      .from("leads")
      .update({ manychat_subscriber_id: subscriber.subscriberId })
      .eq("id", lead.id);
    if (updateError) {
      console.error(`❌ Failed to update lead ${lead.id}:`, updateError);
      return false;
    }
    return true;
  }
  return false;
}

/** Links the tenant's leads without a subscriber to one by phone; a failed read is logged and counts as none. */
export async function matchLeads(
  db: Db,
  tenantId: string,
  subscribersMap: SubscribersMap,
): Promise<{ leadsMatched: number; leadsChecked: number }> {
  let leadsMatched = 0;
  const { data: leadsNeedingSync, error: leadsError } = await db
    .from("leads")
    .select("id, company_name, phone, tenant_id")
    .eq("tenant_id", tenantId)
    .is("manychat_subscriber_id", null);
  if (leadsError) {
    console.error("❌ Error fetching leads:", leadsError);
  } else {
    for (const lead of (leadsNeedingSync || []) as Array<SyncLead>) {
      if (
        lead.phone &&
        (await linkLead(
          db,
          lead as SyncLead & { phone: string },
          subscribersMap,
        ))
      ) {
        leadsMatched++;
      }
    }
  }
  return { leadsMatched, leadsChecked: leadsNeedingSync?.length || 0 };
}
