import type {
  CreativeItem,
  CreativeProjectType,
  ManualCreativePayload,
} from "@/components/marketing/departments/creative/types";
import {
  copyPullSummary,
  overlayCopyHandoffPayload,
  stampCopyPayloadAfterHandoff,
} from "@/components/marketing/copyHandoff";
import type { CreativeVisualStyleId } from "@/components/marketing/departments/creative/visualStyles";
import { ensurePipelineForClient } from "@/components/marketing/lib/ensurePipeline";
import { makeStoryboardFrame } from "@/components/marketing/departments/creative/utils";
import { saveVideoStoryboard } from "@/components/marketing/departments/creative/videoScenesStore";
import { supabase } from "@/integrations/supabase/client";

export interface NewCreativeProject {
  tenantId: string;
  clientId: string | null;
  title: string;
  brief: string;
  copyText: string;
  format: string;
  projectType: CreativeProjectType;
  visualStyle: CreativeVisualStyleId;
  linkedCopy: CreativeItem | null;
}

/** Creates the creative project (video ones with a first frame) and stamps the linked copy project; returns its id. */
export async function createCreativeProject(
  project: NewCreativeProject,
): Promise<string> {
  const { tenantId, linkedCopy } = project;
  const stage = project.clientId
    ? await findClientCreativeStage(project.clientId, tenantId)
    : { pipelineId: null, stageId: null };
  const at = new Date().toISOString();
  const { data, error } = await supabase
    .from("marketing_work_items")
    .insert({
      tenant_id: tenantId,
      client_id: project.clientId,
      pipeline_id: stage.pipelineId,
      current_stage_id: stage.stageId,
      title: project.title.trim(),
      status: "draft",
      target_channel: project.projectType === "video" ? "video" : "creative",
      payload: newProjectPayload(project, at),
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  if (project.projectType === "video") {
    await saveVideoStoryboard({
      tenantId,
      itemId: data.id,
      frames: [makeStoryboardFrame(1)],
      persistedStills: new Map(),
    });
  }
  if (linkedCopy) {
    const { error: stampError } = await supabase
      .from("marketing_work_items")
      .update({
        payload: stampCopyPayloadAfterHandoff(linkedCopy.payload, data.id, at),
      })
      .eq("id", linkedCopy.id)
      .eq("tenant_id", tenantId);
    if (stampError) {
      throw stampError;
    }
  }
  return data.id;
}

/** The client's campaigns pipeline and creative stage; throws when either is missing. */
async function findClientCreativeStage(clientId: string, tenantId: string) {
  const pipeline = await ensurePipelineForClient({
    clientId,
    tenantId,
    track: "campaigns",
  });
  if (!pipeline) {
    throw new Error("לא ניתן לפתוח פייפליין קמפיינים ללקוח");
  }
  const { data: stages, error: stageError } = await supabase
    .from("marketing_pipeline_stages")
    .select("id,stage_type")
    .eq("pipeline_id", pipeline.id);
  if (stageError) {
    throw stageError;
  }
  const stageId =
    stages?.find((stage) => stage.stage_type === "creative")?.id ?? null;
  if (!stageId) {
    throw new Error("שלב הקריאייטיב לא נמצא");
  }
  return { pipelineId: pipeline.id, stageId };
}

/** The new project's payload: the manual brief, or the linked copy project's handoff. */
function newProjectPayload(
  project: NewCreativeProject,
  at: string,
): ManualCreativePayload {
  const { linkedCopy, format, projectType, visualStyle } = project;
  if (!linkedCopy) {
    return {
      brief_text: project.brief.trim() || undefined,
      copy_text: project.copyText.trim() || undefined,
      format,
      project_type: projectType,
      visual_style: visualStyle,
      department: "creative",
      intake_source: "manual",
    };
  }
  const summary = copyPullSummary(linkedCopy.payload);
  return overlayCopyHandoffPayload({
    existingPayload: {
      department: "creative",
      project_type: projectType,
      format,
      visual_style: visualStyle,
      intake_source: "copy_link",
    },
    copyPayload: {
      ...(linkedCopy.payload ?? {}),
      copy_text: project.copyText.trim() || summary.copyText,
      brief_text: project.brief.trim() || summary.briefText,
    },
    copyItem: { id: linkedCopy.id, title: linkedCopy.title },
    concepts: summary.concepts,
    approved: summary.approved,
    at,
  });
}
