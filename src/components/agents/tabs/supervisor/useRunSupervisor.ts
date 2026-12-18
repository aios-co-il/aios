import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/** Run the supervisor once on a goal; it delegates to its children. */
export function useRunSupervisor(agentId: string, tenantId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (goal: string) => {
      const { data, error } = await supabase.functions.invoke(
        "run-agent-supervisor",
        {
          body: { supervisor_agent_id: agentId, goal, tenant_id: tenantId },
        },
      );
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: (d) => {
      toast.success(
        "Supervisor רץ — " + (d?.delegations?.length ?? 0) + " האצלות",
      );
      qc.invalidateQueries({ queryKey: ["agent-runs", tenantId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
