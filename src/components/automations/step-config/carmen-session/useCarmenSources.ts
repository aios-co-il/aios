import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { loadCarmenConnections } from "./loadCarmenConnections";

/** The tenant's active AI agents, by name. */
export function useCarmenAgents(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["all-agents-for-carmen", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("ai_agents")
        .select("id, name")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .order("name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}

/** The tenant's WhatsApp groups that are not blocked, by name. */
export function useCarmenGroups(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["whatsapp-groups-for-carmen", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("whatsapp_groups")
        .select("id, group_name, group_chat_id, is_blocked")
        .eq("tenant_id", tenantId)
        .or("is_blocked.is.null,is_blocked.eq.false")
        .order("group_name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}

/** WhatsApp connections the session can be pinned to (own and shared). */
export function useCarmenConnections(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["wa-connections-for-carmen", tenantId],
    queryFn: () => loadCarmenConnections(tenantId),
    enabled: !!tenantId,
  });
}
