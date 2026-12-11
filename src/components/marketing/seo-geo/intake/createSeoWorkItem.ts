import { supabase } from "@/integrations/supabase/client";
import { ensurePipelineForClient } from "@/components/marketing/lib/ensurePipeline";

/** Open the client's SEO/GEO pipeline and create a draft project at its target_seo stage. */
export async function createSeoWorkItem(
  clientId: string | null,
  title: string,
  tenantId: string,
) {
  if (!clientId || !title.trim()) {
    throw new Error("נדרש לקוח ושם תוכנית");
  }
  const pipeline = await ensurePipelineForClient({
    clientId,
    tenantId,
    track: "seo_geo",
  });
  if (!pipeline?.id) {
    throw new Error(
      "לא ניתן לפתוח pipeline SEO/GEO ללקוח — נסה שוב או פנה לתמיכה",
    );
  }
  const { data: stages, error: stageError } = await supabase
    .from("marketing_pipeline_stages")
    .select("id,stage_type")
    .eq("pipeline_id", pipeline.id);
  if (stageError) {
    throw stageError;
  }
  const stageId =
    stages?.find((stage) => stage.stage_type === "target_seo")?.id ?? null;
  if (!stageId) {
    throw new Error("שלב SEO/GEO לא נמצא");
  }

  const { data, error } = await supabase
    .from("marketing_work_items")
    .insert({
      tenant_id: tenantId,
      client_id: clientId,
      pipeline_id: pipeline.id,
      current_stage_id: stageId,
      title: title.trim(),
      status: "draft",
      target_channel: "seo",
      payload: { department: "seo", intake_source: "pending" },
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  return data.id as string;
}
