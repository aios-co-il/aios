import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { loadCarmenTasks } from "./tasks/list/loadCarmenTasks";

export const carmenTasksKey = (tenantId: string | null) =>
  ["carmen-tasks", tenantId] as const;

export function useCarmenTasks(tenantId: string | null) {
  return useQuery({
    queryKey: carmenTasksKey(tenantId),
    enabled: !!tenantId,
    refetchInterval: 20_000,
    queryFn: () => loadCarmenTasks(tenantId ?? ""),
  });
}

export type CarmenAgentOption = {
  id: string;
  name: string;
  engine: string | null;
};

export function useTenantAgents(tenantId: string | null) {
  return useQuery({
    queryKey: ["carmen-task-agents", tenantId],
    enabled: !!tenantId,
    queryFn: async (): Promise<Array<CarmenAgentOption>> => {
      const { data, error } = await supabase
        .from("ai_agents")
        .select("id, name, engine")
        .eq("tenant_id", tenantId!)
        .order("created_at");
      if (error) {
        throw error;
      }
      return (data ?? []) as Array<CarmenAgentOption>;
    },
  });
}
