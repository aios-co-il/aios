import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The client a snapshot is for. */
export type SnapshotClient = {
  id: string;
  name: string;
  website: string | null;
  ahrefs_domain: string | null;
  agency_id: string;
  tenant_id: string;
};

/** The client `clientId`, or null when there is none or it has no tenant. */
export async function loadClient(
  supabase: DbClient,
  clientId: string,
): Promise<SnapshotClient | null> {
  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, name, website, ahrefs_domain, agency_id, tenant_id")
    .eq("id", clientId)
    .single();
  if (clientError || !client || !client.tenant_id) {
    return null;
  }
  return { ...client, tenant_id: client.tenant_id };
}
