import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The agencies of the tenant, for the product's optional agency. */
export function useOwnedAgencies(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: ["owned-agencies", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("agencies")
        .select("id, name")
        .eq("tenant_id", tenantId)
        .order("name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}
