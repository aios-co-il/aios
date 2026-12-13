import type { Db } from "../db.ts";
import { getPhoneVariations } from "../phone.ts";
import type { SyncClient } from "./clients.ts";
import { subscriberCandidates } from "./match.ts";
import type { SubscribersMap } from "./subscribers.ts";

/** Sets the first subscriber whose update succeeds on the client; true when one did. */
async function linkClient(
  db: Db,
  client: SyncClient & { phone: string },
  subscribersMap: SubscribersMap,
): Promise<boolean> {
  for (const subscriber of subscriberCandidates(client.phone, subscribersMap)) {
    const { error: updateError } = await db
      .from("clients")
      .update({ manychat_subscriber_id: subscriber.subscriberId })
      .eq("id", client.id);
    if (!updateError) {
      return true;
    }
    console.error(`   ❌ Failed to update client ${client.id}:`, updateError);
  }
  return false;
}

/** Whether a lead of the given tenants has one of the phone's variations. */
async function existsAsLead(
  db: Db,
  phone: string,
  tenantIds: Array<string>,
): Promise<boolean> {
  // tenant-scope: the tenant and the tenants owning its shared-agency clients.
  const { data: leads } = await db
    .from("leads")
    .select("id, phone")
    .in("tenant_id", tenantIds)
    .or(
      getPhoneVariations(phone)
        .map((v) => `phone.eq.${v}`)
        .join(","),
    )
    .limit(1);
  return !!(leads && leads.length > 0);
}

/** Links unsynced clients to subscribers by phone; counts matches and clients that are neither matched nor leads. */
export async function matchClients(
  db: Db,
  clientsNeedingSync: Array<SyncClient>,
  subscribersMap: SubscribersMap,
  tenantIds: Array<string>,
): Promise<{ clientsMatched: number; notMatched: number }> {
  let clientsMatched = 0;
  let notMatched = 0;
  for (const client of clientsNeedingSync) {
    if (!client.phone) {
      continue;
    }
    const phoned = client as SyncClient & { phone: string };
    if (await linkClient(db, phoned, subscribersMap)) {
      clientsMatched++;
    } else if (!(await existsAsLead(db, client.phone, tenantIds))) {
      notMatched++;
    }
  }
  return { clientsMatched, notMatched };
}
