import type { Db } from "../db.ts";
import { json } from "../responses.ts";

/** A client as the sync reads it. */
export type SyncClient = {
  id: string;
  phone: string | null;
  manychat_subscriber_id: string | null;
  tenant_id: string;
  agency_id: string;
  name: string;
};

/** The ids of the agencies the tenant owns, then those shared with it, or the 500 response to send. */
async function accessibleAgencyIds(
  db: Db,
  tenantId: string,
): Promise<Array<string> | Response> {
  const { data: ownedAgencies, error: ownedAgenciesError } = await db
    .from("agencies")
    .select("id")
    .eq("tenant_id", tenantId);
  if (ownedAgenciesError) {
    console.error("❌ Error fetching owned agencies:", ownedAgenciesError);
    return json({ error: "Failed to fetch agencies" }, 500);
  }
  const { data: sharedAgencies, error: sharedAgenciesError } = await db
    .from("agency_tenant_access")
    .select("agency_id")
    .eq("accessing_tenant_id", tenantId);
  if (sharedAgenciesError) {
    console.error("❌ Error fetching shared agencies:", sharedAgenciesError);
    return json({ error: "Failed to fetch shared agencies" }, 500);
  }
  return [
    ...(ownedAgencies || []).map((a: { id: string }) => a.id),
    ...(sharedAgencies || []).map((a: { agency_id: string }) => a.agency_id),
  ];
}

/** Every client of the tenant's owned and shared agencies, or the 500 response to send. */
export async function clientsInScope(
  db: Db,
  tenantId: string,
): Promise<Array<SyncClient> | null | Response> {
  const allAgencyIds = await accessibleAgencyIds(db, tenantId);
  if (allAgencyIds instanceof Response) {
    return allAgencyIds;
  }
  const { data: clients, error: clientsError } = await db
    .from("clients")
    .select("id, phone, manychat_subscriber_id, tenant_id, agency_id, name")
    .in(
      "agency_id",
      // A dummy uuid matches nothing when there are no agencies.
      allAgencyIds.length > 0
        ? allAgencyIds
        : ["00000000-0000-0000-0000-000000000000"],
    );
  if (clientsError) {
    console.error("❌ Error fetching clients:", clientsError);
    return json({ error: "Failed to fetch clients" }, 500);
  }
  return clients;
}
