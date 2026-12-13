import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";
import { parseEvalDataset } from "../parseEvalDataset";

/** Insert a new eval for the agent in the current tenant. */
export function useCreateEval(
  agentId: string,
  tenantId: string | null,
  form: { name: string; datasetStr: string },
  onCreated: () => void,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const payload = {
        tenant_id: requireTenantId(tenantId),
        dataset: parseEvalDataset(form.datasetStr),
        agent_id: agentId,
        name: form.name,
      };
      const { error } = await supabase.from("agent_evals").insert(payload);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-evals", agentId] });
      onCreated();
      toast.success("Eval נוצר");
    },
    onError: (e: any) => toast.error(e.message),
  });
}
