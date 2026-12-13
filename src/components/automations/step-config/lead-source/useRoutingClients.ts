import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's clients a Facebook form's leads can be routed to. */
export function useRoutingClients(
  tenantId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["clients-for-flow-lead-routing", tenantId],
    enabled: Boolean(tenantId && enabled),
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("clients")
        .select("id,name,contact_name,phone")
        .eq("tenant_id", tenantId)
        .order("name");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });
}
