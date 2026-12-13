import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { pickCarmenAgent } from "../../../../supabase/functions/_shared/carmen/carmen-agent.ts";

/** The tenant's Carmen agent row, picked from its `ai_agents`. */
export function useCarmenAgent(tenantId: string | null) {
  return useQuery({
    queryKey: ["ai-agents", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agents")
        .select("*")
        .eq("tenant_id", tenantId!)
        .order("created_at");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
    select: pickCarmenAgent,
  });
}

/** The Carmen agent row the panel's settings pages edit. */
export type CarmenAgent = NonNullable<
  ReturnType<typeof useCarmenAgent>["data"]
>;
