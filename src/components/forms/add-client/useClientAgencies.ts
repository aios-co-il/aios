import { skipToken, useQuery } from "@tanstack/react-query";
import { useDefaultAgencyId } from "@/hooks/useDefaultAgencyId";
import { supabase } from "@/integrations/supabase/client";

interface ClientAgency {
  id: string;
  name: string;
}

/**
 * The agencies a new client can open under, and the one the form starts on:
 * the organization's default, or the only one there is.
 */
export function useClientAgencies(tenantId: string | null | undefined) {
  const defaultAgencyId = useDefaultAgencyId(tenantId);
  const { data: agencies } = useQuery({
    queryKey: ["agencies-for-client", tenantId],
    queryFn: tenantId ? () => fetchClientAgencies(tenantId) : skipToken,
  });
  const initialAgencyId =
    defaultAgencyId ?? (agencies?.length === 1 ? agencies[0].id : undefined);
  return { agencies, initialAgencyId };
}

/** The organization's own agencies and those shared with it, by name. */
async function fetchClientAgencies(
  tenantId: string,
): Promise<Array<ClientAgency>> {
  const { data: owned, error: ownedError } = await supabase
    .from("agencies")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .order("name");
  if (ownedError) {
    throw ownedError;
  }

  const { data: access, error: sharedError } = await supabase
    .from("agency_tenant_access")
    .select("agency_id, agencies(id, name)")
    .eq("accessing_tenant_id", tenantId);
  if (sharedError) {
    throw sharedError;
  }

  const byId = new Map<string, ClientAgency>();
  for (const agency of [...owned, ...access.map((row) => row.agencies)]) {
    if (agency && !byId.has(agency.id)) {
      byId.set(agency.id, agency);
    }
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "he"));
}
