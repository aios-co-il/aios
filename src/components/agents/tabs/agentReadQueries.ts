import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT } from "@/lib/agentMcpConnectionsClientSelect";

/** Browser-visible MCP connection row (no OAuth secrets). */
export type AgentMcpConnectionRow = Omit<
  Database["public"]["Tables"]["agent_mcp_connections"]["Row"],
  "auth_url" | "oauth_tokens" | "client_metadata"
>;

/** Read connections for the selected agent and its tenant. */
export function useMcpConnections(agentId: string, tenantId: string | null) {
  return useQuery({
    queryKey: ["mcp-connections", agentId, tenantId],
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("agent_mcp_connections")
            .select(AGENT_MCP_CONNECTIONS_AUTHENTICATED_SELECT)
            .filter("tenant_id", "eq", tenantId)
            .or(`agent_id.eq.${agentId},agent_id.is.null`)
            .order("created_at", { ascending: false });
          if (error) {
            console.error("useMcpConnections:", error);
            throw error;
          }
          return (data ?? []) as unknown as Array<AgentMcpConnectionRow>;
        }
      : skipToken,
  });
}

/** Read potential children within the selected supervisor's tenant. */
export function useSupervisorCandidates(
  agentId: string,
  tenantId: string | null,
) {
  return useQuery({
    queryKey: ["ai-agents", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("ai_agents")
            .select("id, name, talent")
            .filter("tenant_id", "eq", tenantId)
            .neq("id", agentId);
          return data ?? [];
        }
      : skipToken,
  });
}

/** Poll steps only after a run has been selected. */
export function useAgentRunSteps(selectedRunId: string | null) {
  return useQuery({
    queryKey: ["agent-run-steps", selectedRunId],
    queryFn: selectedRunId
      ? async () => {
          const { data } = await supabase
            .from("agent_action_log")
            .select("*")
            .filter("run_id", "eq", selectedRunId)
            .order("step_index", { ascending: true });
          return data ?? [];
        }
      : skipToken,
    refetchInterval: 3000,
  });
}
