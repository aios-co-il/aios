/** The tenant's agencies, for the toolbar's change-agency list. */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Reads the agencies of `tenantId` by name; none while no tenant is known. */
export function useBulkAgencies(tenantId?: string | null) {
  const { data: agencies = [] } = useQuery({
    queryKey: ["agencies-for-bulk", tenantId],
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
  return agencies;
}
