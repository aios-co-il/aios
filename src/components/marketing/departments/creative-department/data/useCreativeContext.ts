import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ensurePipelineForClient } from "@/components/marketing/lib/ensurePipeline";
import type { CreativeItem } from "@/components/marketing/departments/creative/types";

/** The selected client's campaigns pipeline with its creative, copy and paid stages. */
export function useCreativeContext(
  selected: CreativeItem | null,
  tenantId: string,
) {
  const { data: context, isLoading: loadingContext } = useQuery({
    queryKey: ["creative-department-context", selected?.client_id, tenantId],
    queryFn: async () => {
      if (!selected?.client_id) {
        return null;
      }
      const pipeline = await ensurePipelineForClient({
        clientId: selected.client_id,
        tenantId,
        track: "campaigns",
      });
      if (!pipeline) {
        throw new Error("לא ניתן לפתוח פייפליין קמפיינים ללקוח");
      }
      const { data: stages, error } = await supabase
        .from("marketing_pipeline_stages")
        .select("id, stage_type, sort_order")
        .eq("pipeline_id", pipeline.id)
        .order("sort_order");
      if (error) {
        throw error;
      }
      const creativeStage =
        stages?.find((stage) => stage.stage_type === "creative") ?? null;
      if (!creativeStage) {
        throw new Error("שלב הקריאייטיב לא נמצא בפייפליין");
      }
      return {
        pipeline,
        creativeStage,
        copyStage: stages?.find((stage) => stage.stage_type === "copy") ?? null,
        campaignStage:
          stages?.find((stage) => stage.stage_type === "target_paid") ?? null,
      };
    },
    enabled: !!selected?.client_id,
  });
  return { context, loadingContext };
}
