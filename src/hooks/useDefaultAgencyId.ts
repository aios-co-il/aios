import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * The agency the organization marked as its default on the Agencies page, for
 * preselecting it on a new client. Undefined while it loads, null when none is
 * marked or the user cannot see it. An agency shared from another organization
 * does not count: its flag is that organization's choice.
 */
export function useDefaultAgencyId(tenantId: string | null | undefined) {
  const { data } = useQuery({
    // Under the ["agencies", tenantId] prefix, which the Agencies page
    // invalidates when the default changes.
    queryKey: ["agencies", tenantId, "default"],
    queryFn: tenantId ? () => fetchDefaultAgencyId(tenantId) : skipToken,
  });
  return data;
}

/** Reads the organization's own default agency. */
async function fetchDefaultAgencyId(tenantId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("agencies")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("is_default", true)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.id ?? null;
}
