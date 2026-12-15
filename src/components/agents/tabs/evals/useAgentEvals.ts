import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** The agent's evals and its 20 latest eval runs. */
export function useAgentEvalLists(agentId: string) {
  const { data: evals } = useQuery({
    queryKey: ["agent-evals", agentId],
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_evals")
        .select("*")
        .eq("agent_id", agentId)
        .order("created_at", { ascending: false });

      return data ?? [];
    },
  });

  const { data: runs } = useQuery({
    queryKey: ["agent-eval-runs", agentId],
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_eval_runs")
        .select("*")
        .eq("agent_id", agentId)
        .order("started_at", { ascending: false })
        .limit(20);

      return data ?? [];
    },
  });

  return { evals, runs };
}

/** Run an eval on the server, and delete an eval. */
export function useEvalActions(agentId: string, tenantId: string | null) {
  const qc = useQueryClient();

  const runEval = useMutation({
    mutationFn: async (eval_id: string) => {
      const { data, error } = await supabase.functions.invoke(
        "run-agent-eval",
        {
          body: { eval_id, tenant_id: tenantId },
        },
      );
      if (error) {
        throw error;
      }

      return data;
    },
    onSuccess: (d) => {
      toast.success(
        `Eval הסתיים: ${d?.passed}/${d?.total} עברו (avg ${Number(d?.avg_score).toFixed(1)})`,
      );
      qc.invalidateQueries({ queryKey: ["agent-eval-runs", agentId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeEval = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("agent_evals")
        .delete()
        .eq("id", id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["agent-evals", agentId] }),
  });

  return { runEval, removeEval };
}
