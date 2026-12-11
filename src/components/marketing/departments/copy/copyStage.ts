import { ensurePipelineForClient } from "@/components/marketing/lib/ensurePipeline";
import { supabase } from "@/integrations/supabase/client";

export interface CopyStage {
  pipelineId: string | null;
  stageId: string | null;
}

/** Ensures the client's campaigns pipeline and finds its copy stage. */
export async function findCopyStage(
  clientId: string,
  tenantId: string,
): Promise<CopyStage> {
  const pipeline = await ensurePipelineForClient({
    clientId,
    tenantId,
    track: "campaigns",
  });
  if (!pipeline) {
    return { pipelineId: null, stageId: null };
  }
  const { data: stages, error } = await supabase
    .from("marketing_pipeline_stages")
    .select("id,stage_type")
    .eq("pipeline_id", pipeline.id);
  if (error) {
    throw error;
  }
  return {
    pipelineId: pipeline.id,
    stageId: stages?.find((stage) => stage.stage_type === "copy")?.id ?? null,
  };
}
