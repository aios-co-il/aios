import { supabase } from "@/integrations/supabase/client";
import type { SeoReportClient } from "./seoReportTypes";

const CLIENT_COLUMNS = "id, name, agency_id, website, is_seo_client";

/** Reads the clients of agencies another tenant shared with this one. */
async function fetchSharedAgencyClients(
  sharedAgencyIds: Array<string>,
): Promise<Array<SeoReportClient>> {
  if (sharedAgencyIds.length === 0) {
    return [];
  }
  const { data, error } = await supabase
    .from("clients")
    .select(CLIENT_COLUMNS)
    .in("agency_id", sharedAgencyIds);
  if (error) {
    throw error;
  }
  return data || [];
}

/**
 * Lists the clients the SEO report can be made for: the tenant's own clients
 * plus clients of agencies shared with it, deduped and sorted by name.
 */
export async function fetchSeoReportClients(
  tenantId: string,
  assignedClientIds: Array<string> | undefined,
): Promise<Array<SeoReportClient>> {
  const ownPromise = supabase
    .from("clients")
    .select(CLIENT_COLUMNS)
    .eq("tenant_id", tenantId);
  const sharedAgenciesPromise = supabase
    .from("agency_tenant_access")
    .select("agency_id")
    .eq("accessing_tenant_id", tenantId);

  const [ownRes, sharedRes] = await Promise.all([
    ownPromise,
    sharedAgenciesPromise,
  ]);
  if (ownRes.error) {
    throw ownRes.error;
  }
  if (sharedRes.error) {
    throw sharedRes.error;
  }

  const sharedAgencyIds = (sharedRes.data || [])
    .map((r) => r.agency_id)
    .filter(Boolean);
  const sharedClients = await fetchSharedAgencyClients(sharedAgencyIds);

  const map = new Map<string, SeoReportClient>();
  [...(ownRes.data || []), ...sharedClients].forEach((c) => map.set(c.id, c));
  let result = Array.from(map.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "he"),
  );
  if (assignedClientIds) {
    result = result.filter((c) => assignedClientIds.includes(c.id));
  }
  return result;
}
