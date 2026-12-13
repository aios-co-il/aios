import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's GitHub token row, the agent's approval queue and its action log. */
export function useGithubAgentData(tenantId: string | null | undefined) {
  // Get saved credentials
  const { data: credential } = useQuery({
    queryKey: ["agent-credentials", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return null;
      }
      const { data } = await supabase
        .from("agent_credentials" as any)
        // Never the token column: the browser has no grant on it.
        .select("id, credential_name, metadata")
        .eq("tenant_id", tenantId)
        .eq("credential_type", "github_token")
        .single();
      return data as any;
    },
    enabled: !!tenantId,
  });

  // Get approval queue
  const { data: approvals = [] } = useQuery({
    queryKey: ["agent-approvals", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data } = await supabase
        .from("agent_approval_queue" as any)
        .select("*")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(20);
      return (data || []) as Array<any>;
    },
    enabled: !!tenantId,
  });

  // Get action log
  const { data: actionLog = [] } = useQuery({
    queryKey: ["agent-action-log", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data } = await supabase
        .from("agent_action_log" as any)
        .select("*")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(30);
      return (data || []) as Array<any>;
    },
    enabled: !!tenantId,
  });

  return { credential, approvals, actionLog };
}
