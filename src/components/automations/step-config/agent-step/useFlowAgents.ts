import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FlowAgentRow } from "./types";

/** The tenant's active AI agents, newest first. */
export function useFlowAgents(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["ai-agents", tenantId],
    queryFn: async (): Promise<Array<FlowAgentRow>> => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("ai_agents")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (error) {
        throw error;
      }
      return data as unknown as Array<FlowAgentRow>;
    },
    enabled: !!tenantId,
  });
}
