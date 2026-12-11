import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ensurePipelineForClient } from "@/components/marketing/lib/ensurePipeline";
import {
  ALL_CLIENTS_FILTER,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";

/** The client's SEO/GEO pipeline and its target_seo stage, opened on first use. */
export function useSeoDepartmentContext(
  clientFilter: MarketingClientFilter,
  tenantId: string,
) {
  return useQuery({
    queryKey: ["seo-department-context", clientFilter, tenantId],
    queryFn: async () => {
      if (!clientFilter || clientFilter === ALL_CLIENTS_FILTER) {
        return null;
      }
      const pipeline = await ensurePipelineForClient({
        clientId: clientFilter,
        tenantId,
        track: "seo_geo",
      });
      if (!pipeline) {
        throw new Error("לא ניתן לפתוח סביבת SEO/GEO");
      }
      const { data, error } = await supabase
        .from("marketing_pipeline_stages")
        .select("id,stage_type")
        .eq("pipeline_id", pipeline.id);
      if (error) {
        throw error;
      }
      return {
        pipeline,
        seoStage:
          data?.find((stage) => stage.stage_type === "target_seo") ?? null,
      };
    },
    enabled: !!clientFilter && clientFilter !== ALL_CLIENTS_FILTER,
  });
}
