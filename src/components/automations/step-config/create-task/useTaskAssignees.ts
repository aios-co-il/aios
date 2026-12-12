import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** The org's active agencies and campaigners a new task can default to. */
export function useTaskAssignees(tenantId: string | undefined) {
  const { data: agencies } = useQuery({
    queryKey: ["agencies-for-task-config", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("agencies")
        .select("id, name")
        .eq("tenant_id", tenantId)
        .eq("status", "active")
        .order("name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });

  const { data: campaigners } = useQuery({
    queryKey: ["campaigners-for-task-config", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("campaigners")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .order("full_name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });

  return { agencies, campaigners };
}
