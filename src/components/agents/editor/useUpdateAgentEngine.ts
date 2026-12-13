import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";

/** Save the agent's brain (engine) and reload the tenant's agent list. */
export function useUpdateAgentEngine(agentId: string) {
  const qc = useQueryClient();
  const { tenantId } = useCurrentTenant();
  return useMutation({
    mutationFn: async (engine: string) => {
      const { error } = await supabase
        .from("ai_agents")
        .update({ engine })
        .eq("id", agentId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
      toast.success("המוח עודכן");
    },
    onError: (e) => toast.error(e.message),
  });
}
