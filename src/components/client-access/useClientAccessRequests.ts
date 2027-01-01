import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The key every read of an organization's client access requests shares. */
export function clientAccessKey(tenantId: string | null) {
  return ["client-access-requests", tenantId];
}

/**
 * The organization's open requests to be assigned to an existing client,
 * oldest first. RLS returns them only to the organization's admins.
 */
export function useClientAccessRequests(tenantId: string | null) {
  return useQuery({
    queryKey: clientAccessKey(tenantId),
    queryFn: tenantId ? () => loadRequests(tenantId) : skipToken,
    refetchInterval: 60_000,
  });
}

export type ClientAccessRequestView = Awaited<
  ReturnType<typeof loadRequests>
>[number];

/** Reads the open requests with the names the page shows. */
async function loadRequests(tenantId: string) {
  const { data, error } = await supabase
    .from("client_access_requests")
    .select(
      "id, requested_name, created_at, client:clients(name, agency:agencies(name)), campaigner:campaigners(full_name)",
    )
    .eq("tenant_id", tenantId)
    .eq("status", "pending")
    .order("created_at");
  if (error) {
    throw error;
  }
  return data;
}
