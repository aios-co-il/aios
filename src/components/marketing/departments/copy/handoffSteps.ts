import type { HandoffWorkItem } from "@/components/marketing/copyHandoff";
import type { CopyPayload } from "../../copyPayload";
import { ensurePipelineForClient } from "@/components/marketing/lib/ensurePipeline";
import { readCopyWorkItem } from "../../copyPayload";
import { supabase } from "@/integrations/supabase/client";

/** The client's campaigns pipeline and its creative stage; throws when either is missing. */
export async function findCreativeStage(clientId: string, tenantId: string) {
  const pipeline = await ensurePipelineForClient({
    clientId,
    tenantId,
    track: "campaigns",
  });
  if (!pipeline) {
    throw new Error("לא נמצא פייפליין");
  }
  const { data: stages, error: stageError } = await supabase
    .from("marketing_pipeline_stages")
    .select("id,stage_type")
    .eq("pipeline_id", pipeline.id);
  if (stageError) {
    throw stageError;
  }
  const creativeStage = stages?.find(
    (stage) => stage.stage_type === "creative",
  );
  if (!creativeStage) {
    throw new Error("שלב קריאייטיב לא נמצא");
  }
  return { pipelineId: pipeline.id, creativeStageId: creativeStage.id };
}

/** The chosen creative project; throws when it does not exist. */
export async function loadHandoffTarget(
  tenantId: string,
  targetId: string,
): Promise<HandoffWorkItem> {
  const { data: target, error: targetError } = await supabase
    .from("marketing_work_items")
    .select(
      "id,title,status,payload,current_stage_id,client_id,pipeline_id,created_at,updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("id", targetId)
    .maybeSingle();
  if (targetError) {
    throw targetError;
  }
  if (!target) {
    throw new Error("פרויקט הקריאייטיב שנבחר לא נמצא");
  }
  return readCopyWorkItem(target);
}

/** Puts the creative payload on the existing project as a draft. */
export async function updateCreativeProject(
  tenantId: string,
  id: string,
  payload: CopyPayload,
): Promise<void> {
  const { error } = await supabase
    .from("marketing_work_items")
    .update({ status: "draft", payload })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
}

/** Creates a creative draft project on the client's creative stage. */
export async function createCreativeProject(params: {
  tenantId: string;
  clientId: string;
  pipelineId: string;
  stageId: string;
  title: string | null;
  payload: CopyPayload;
}): Promise<{ id: string; title: string | null }> {
  const { data: created, error } = await supabase
    .from("marketing_work_items")
    .insert({
      tenant_id: params.tenantId,
      client_id: params.clientId,
      pipeline_id: params.pipelineId,
      current_stage_id: params.stageId,
      title: params.title,
      status: "draft",
      target_channel: "creative",
      payload: params.payload,
    })
    .select("id,title")
    .single();
  if (error) {
    throw error;
  }
  return created;
}
