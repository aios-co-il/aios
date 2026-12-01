import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { relationName } from "../tool-contracts-crm.ts";
import type { MarketingWorkItemListRow } from "../tool-contracts-marketing.ts";

import type { ToolExecutionContext } from "../tool-context.ts";
import type { MarketingStageSummary } from "../tool-contracts-marketing.ts";

type GetMarketingWorkItemArgs = { item_id: string };

/** Preserves the existing get_marketing_work_item executor and side-effect order. */
export async function executeGetMarketingWorkItem(
  args: GetMarketingWorkItemArgs,
  context: ToolExecutionContext,
) {
  const input = getMarketingWorkItemInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data: item, error } = await supabase
    .from("marketing_work_items")
    .select(
      "id, title, status, target_channel, client_id, pipeline_id, current_stage_id, payload, links, scheduled_date, created_at, updated_at, clients(name)",
    )
    .eq("id", input.item_id)
    .eq("tenant_id", tenantId)
    .maybeSingle()
    .returns<
      MarketingWorkItemListRow & {
        links: unknown;
        scheduled_date: string | null;
        created_at: string;
      }
    >();
  if (error || !item) {
    return { error: "עבודה לא נמצאה" };
  }
  let stage = null;
  if (item.current_stage_id) {
    const { data: st } = await supabase
      .from("marketing_pipeline_stages")
      .select("id, name, stage_type, sort_order")
      .eq("id", item.current_stage_id)
      .maybeSingle();
    stage = st;
  }
  let stages: Array<MarketingStageSummary> = [];
  if (item.pipeline_id) {
    const { data: sts } = await supabase
      .from("marketing_pipeline_stages")
      .select("id, name, stage_type, sort_order")
      .eq("pipeline_id", item.pipeline_id)
      .order("sort_order");
    stages = sts || [];
  }
  return {
    item: { ...item, client_name: relationName(item.clients) },
    current_stage: stage,
    pipeline_stages: stages,
  };
}

/** Fields consumed by getMarketingWorkItem; parse once before executing the tool. */
const getMarketingWorkItemInputSchema = toolInputObjectSchema.pipe(
  z.object({
    item_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "item_id is required" }),
    ),
  }),
);
