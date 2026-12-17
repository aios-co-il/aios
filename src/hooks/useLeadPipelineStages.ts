import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "./useCurrentTenant";

export interface LeadPipelineStage {
  id: string;
  tenant_id: string;
  stage_key: string;
  label: string;
  color: string;
  sort_order: number;
  is_active: boolean;
}

export { useLeadPipelineStageMutations } from "./useLeadPipelineStageMutations";

export function useLeadPipelineStages() {
  const { tenantId } = useCurrentTenant();

  const {
    data: stages = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["lead-pipeline-stages", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }

      const { data, error } = await supabase
        .from("lead_pipeline_stages")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("sort_order");

      if (error) {
        throw error;
      }
      return data as Array<LeadPipelineStage>;
    },
    enabled: !!tenantId,
  });

  const activeStages = stages.filter((s) => s.is_active);

  return { stages, activeStages, isLoading, refetch };
}
