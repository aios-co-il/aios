import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Replay a finished run on the server, then reload the agent's runs. */
export function useReplayRun(agentId: string, tenantId: string | null) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (run_id: string) => {
      const { data, error } = await supabase.functions.invoke(
        "replay-agent-run",
        {
          body: { run_id, tenant_id: tenantId },
        },
      );
      if (error) {
        throw error;
      }

      return data;
    },
    onSuccess: () => {
      toast.success("Replay החל");
      qc.invalidateQueries({ queryKey: ["agent-runs", agentId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** The agent's 50 latest runs, refreshed every 5 seconds. */
export function useAgentRuns(agentId: string) {
  return useQuery({
    queryKey: ["agent-runs", agentId],
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_runs")
        .select("*")
        .eq("agent_id", agentId)
        .order("started_at", { ascending: false })
        .limit(50);

      return data ?? [];
    },
    refetchInterval: 5000,
  });
}
