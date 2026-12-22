import type { DbClient } from "./supabase-clients.ts";
import { findOrCreateClientPipeline } from "./marketing-client-pipeline.ts";

/** What a new marketing work item asks for. The caller has already checked access to the client. */
export type MarketingWorkItemInput = {
  tenantId: string;
  clientId: string;
  title: string;
  brief: string;
  department?: "copy" | "creative" | "seo";
  content_type?: string;
  channel?: string;
  instructions?: string;
  /** Who asked: the payload's intake_source (carmen, onboarding_chat). */
  intakeSource: string;
  /** The signed-in user who created it, or null for a system path. */
  createdBy: string | null;
};

/** The created item, or an error text to show when the client's pipeline is missing a stage. */
export type MarketingWorkItemResult =
  | {
      item_id: string;
      title: string | null;
      department: string;
      stage_type: string;
      status: string;
    }
  | { error: string };

/**
 * Creates a marketing work item on the client's pipeline (created with default stages when
 * missing) at the department's stage. Shared by Carmen's create_marketing_work_item tool and the
 * onboarding chat. Throws when the insert fails.
 */
export async function createMarketingWorkItem(
  supabase: DbClient,
  input: MarketingWorkItemInput,
): Promise<MarketingWorkItemResult> {
  const { tenantId, clientId: client_id } = input;
  const args = input;
  const department = args.department ?? "copy";
  const track = department === "seo" ? "seo_geo" : "campaigns";
  const stageType =
    department === "copy"
      ? "copy"
      : department === "creative"
        ? "creative"
        : "target_seo";

  // Ensure pipeline + default stages (mirrors ensurePipelineForClient). A client can have
  // duplicate pipelines: take the oldest, as the department screens do. A failed lookup
  // creates nothing.
  const found = await findOrCreateClientPipeline(supabase, {
    clientId: client_id,
    tenantId,
    track,
  });
  if ("error" in found) {
    return { error: found.error };
  }
  const pipeline = found;
  const { count: stageCount } = await supabase
    .from("marketing_pipeline_stages")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("pipeline_id", pipeline.id);
  if ((stageCount ?? 0) === 0) {
    const defaultStages = [
      {
        stage_type: "strategy" as const,
        name: "בריף",
        sort_order: 0,
        position_x: 1120,
        position_y: 200,
      },
      {
        stage_type: "copy" as const,
        name: "כתיבת תוכן",
        sort_order: 1,
        position_x: 840,
        position_y: 200,
      },
      {
        stage_type: "creative" as const,
        name: "קריאייטיב",
        sort_order: 2,
        position_x: 560,
        position_y: 200,
      },
      {
        stage_type:
          track === "seo_geo"
            ? ("target_seo" as const)
            : ("target_paid" as const),
        name: track === "seo_geo" ? "SEO / GEO" : "קמפיין ממומן",
        sort_order: 3,
        position_x: 280,
        position_y: 200,
      },
      {
        stage_type: "measurement" as const,
        name: "מדידה",
        sort_order: 4,
        position_x: 0,
        position_y: 200,
      },
    ];
    await supabase.from("marketing_pipeline_stages").insert(
      defaultStages.map((s) => ({
        ...s,
        pipeline_id: pipeline.id,
        tenant_id: tenantId,
        approval_mode: "manual" as const,
        configuration: {},
      })),
    );
  }
  const { data: stages } = await supabase
    .from("marketing_pipeline_stages")
    .select("id, stage_type")
    .eq("tenant_id", tenantId)
    .eq("pipeline_id", pipeline.id);
  const stageId =
    stages?.find(
      (s: { id: string; stage_type: string }) => s.stage_type === stageType,
    )?.id || null;
  if (!stageId) {
    return { error: `שלב ${stageType} לא נמצא בפייפליין` };
  }

  const channel = args.channel || "כללי";
  const { data: item, error } = await supabase
    .from("marketing_work_items")
    .insert({
      tenant_id: tenantId,
      client_id,
      pipeline_id: pipeline.id,
      current_stage_id: stageId,
      title: input.title,
      status: "draft",
      target_channel: String(channel).toLowerCase().replace(/\s+/g, "_"),
      payload: {
        brief_text: input.brief,
        notes: args.instructions || "",
        instructions: args.instructions || "",
        content_type:
          args.content_type || (department === "copy" ? "ad_copy" : department),
        channel,
        department,
        intake_source: input.intakeSource,
      },
      created_by: input.createdBy,
    })
    .select("id, title, status, current_stage_id")
    .single();
  if (error) {
    throw error;
  }
  return {
    item_id: item.id,
    title: item.title,
    department: department as string,
    stage_type: stageType,
    status: item.status,
  };
}
