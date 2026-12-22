import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Layer = "working" | "episodic" | "semantic" | "user_model";

/** Count each stored memory layer for the selected agent. */
export function useMemoryLayerCounts(agentId: string) {
  return useQuery({
    queryKey: ["memory-layer-counts", agentId],
    queryFn: async () => {
      const out: Record<string, number> = {
        working: 0,
        episodic: 0,
        semantic: 0,
        user_model: 0,
      };
      for (const layer of Object.keys(out) as Array<Layer>) {
        const { count } = await supabase
          .from("agent_memory")
          .select("id", { count: "exact", head: true })
          .eq("agent_id", agentId)
          .eq("memory_type", layer);
        out[layer] = count ?? 0;
      }

      return out;
    },
  });
}
