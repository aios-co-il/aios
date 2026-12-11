import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type SidebarTenant = { id: string; name: string };

/** The organizations the user belongs to. */
export function useSidebarTenants(userId: string | null | undefined) {
  const { data } = useQuery({
    queryKey: ["user-tenants", userId],
    queryFn: userId ? () => fetchUserTenants(userId) : skipToken,
  });
  return data;
}

/** Read the user's organizations through their memberships. */
async function fetchUserTenants(userId: string): Promise<Array<SidebarTenant>> {
  const { data, error } = await supabase
    .from("tenant_users")
    .select("tenant_id, tenants(id, name)")
    .eq("user_id", userId);
  if (error) {
    throw error;
  }
  return data.map((tu) => tu.tenants).filter(isTenant);
}

/** Memberships whose organization row could not be read have no tenant. */
function isTenant(tenant: SidebarTenant | null): tenant is SidebarTenant {
  return !!tenant;
}
