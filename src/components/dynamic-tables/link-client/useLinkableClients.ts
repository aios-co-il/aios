import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type LinkableClient = Awaited<
  ReturnType<typeof loadSharedClients>
>[number];

/** Own clients first, then shared ones, each id once, sorted by Hebrew name. */
export function mergeClients(
  own: Array<LinkableClient>,
  shared: Array<LinkableClient>,
): Array<LinkableClient> {
  const map = new Map<string, LinkableClient>();
  for (const c of [...own, ...shared]) {
    if (!map.has(c.id)) {
      map.set(c.id, c);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", "he"),
  );
}

/** Clients of agencies another tenant shared with this one. */
async function loadSharedClients(tenantId: string) {
  const { data: sharedAccess } = await supabase
    .from("agency_tenant_access")
    .select("agency_id")
    .eq("accessing_tenant_id", tenantId);

  const sharedAgencyIds = (sharedAccess || [])
    .map((s) => s.agency_id)
    .filter(Boolean);
  if (sharedAgencyIds.length === 0) {
    return [];
  }
  const { data: sc } = await supabase
    .from("clients")
    .select("id, name, agency_id, agencies(name)")
    .in("agency_id", sharedAgencyIds);
  return sc || [];
}

/** The clients a table can be linked to: the tenant's own and shared ones. */
export function useLinkableClients(tenantId: string, open: boolean) {
  return useQuery({
    queryKey: ["clients-for-table-link", tenantId],
    queryFn: async () => {
      const { data: ownClients, error: ownError } = await supabase
        .from("clients")
        .select("id, name, agency_id, agencies(name)")
        .eq("tenant_id", tenantId)
        .order("name");
      if (ownError) {
        throw ownError;
      }
      const sharedClients = await loadSharedClients(tenantId);
      return mergeClients(ownClients || [], sharedClients);
    },
    enabled: open && !!tenantId,
  });
}
