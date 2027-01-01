import type { DbClient } from "../supabase-clients.ts";
import type { ClientAccessRequest } from "./messages.ts";

export type LoadedRequest = ClientAccessRequest & {
  tenantId: string;
  tenantSlug: string;
  requesterPhone: string | null;
};

/** The requests with the names their messages need. */
export async function loadClientAccessRequests(
  db: Pick<DbClient, "from">,
  ids: Array<string>,
): Promise<Array<LoadedRequest>> {
  // tenant-scope: ids the database returned for a request or decision it had just authorized.
  const { data, error } = await db
    .from("client_access_requests")
    .select(
      "tenant_id, requested_name, tenant:tenants(slug), client:clients(name, agency:agencies(name)), campaigner:campaigners(full_name, phone)",
    )
    .in("id", ids);
  if (error) {
    throw new Error(`client access requests: ${error.message}`);
  }
  return data.map((row) => ({
    tenantId: row.tenant_id,
    tenantSlug: row.tenant.slug,
    requestedName: row.requested_name,
    clientName: row.client.name,
    agencyName: row.client.agency?.name ?? null,
    requesterName: row.campaigner.full_name,
    requesterPhone: row.campaigner.phone,
  }));
}
