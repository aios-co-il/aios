import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's active clients, by name. */
export function useCreativeClients(tenantId: string) {
  const { data: clients = [] } = useQuery({
    queryKey: ["creative-department-clients", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id,name")
        .eq("tenant_id", tenantId)
        .eq("status", "active")
        .order("name");
      if (error) {
        throw error;
      }
      return (data ?? []) as Array<{ id: string; name: string }>;
    },
  });
  return clients;
}
