import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";

/** Merges into Carmen's ai_agents.metadata without dropping unrelated keys. */
export function useCarmenSkinMetadataPatch(
  tenantId: string | null | undefined,
  agent: Tables<"ai_agents"> | null | undefined,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      patch: (metadata: Record<string, unknown>) => Record<string, unknown>,
    ) => {
      if (!agent || !tenantId) {
        throw new Error("לא נמצא סוכן כרמן");
      }
      const { data: fresh, error: readError } = await supabase
        .from("ai_agents")
        .select("metadata")
        .eq("id", agent.id)
        .eq("tenant_id", tenantId)
        .single();
      if (readError) {
        throw readError;
      }
      const base =
        fresh?.metadata && typeof fresh.metadata === "object"
          ? { ...(fresh.metadata as Record<string, unknown>) }
          : {};
      const next = patch(base) as Json;
      const { error } = await supabase
        .from("ai_agents")
        .update({ metadata: next })
        .eq("id", agent.id)
        .eq("tenant_id", tenantId);
      if (error) {
        throw error;
      }
      return next;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["carmen-skins-agent", tenantId] });
      qc.invalidateQueries({ queryKey: ["carmen-identity", tenantId] });
      qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
    },
  });
}
