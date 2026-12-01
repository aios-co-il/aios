import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";
import { marketingWorkItemListRows } from "../marketing-rows.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { MarketingWorkItemListRow } from "../tool-contracts-marketing.ts";
import { readMarketingWorkItemPayload } from "../tool-storage-contracts.ts";

type ListMarketingWorkItemsArgs = {
  client_id?: string;
  department?: "copy" | "creative" | "seo";
  status?: string;
  limit?: number;
};

/** Preserves the existing list_marketing_work_items executor and side-effect order. */
export async function executeListMarketingWorkItems(
  args: ListMarketingWorkItemsArgs,
  context: ToolExecutionContext,
) {
  const input = listMarketingWorkItemsInputSchema.parse(args);

  const { supabase, tenantId } = context;

  let q = supabase
    .from("marketing_work_items")
    .select(
      "id, title, status, target_channel, client_id, pipeline_id, current_stage_id, payload, updated_at, clients(name)",
    )
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(input.limit || 30);
  if (args.client_id) {
    q = q.eq("client_id", args.client_id);
  }
  if (input.status) {
    q = q.eq("status", input.status as MarketingWorkItemListRow["status"]);
  }
  const { data, error } = await q.returns<Array<MarketingWorkItemListRow>>();
  if (error) {
    throw error;
  }
  let items = marketingWorkItemListRows(data || []);
  if (args.department) {
    items = items.filter(
      (it) =>
        (readMarketingWorkItemPayload(it.payload).department || "") ===
        args.department,
    );
  }
  return {
    count: items.length,
    items: items.map((it) => {
      const payload = readMarketingWorkItemPayload(it.payload);
      return {
        id: it.id,
        title: it.title,
        status: it.status,
        department: payload.department || null,
        client_id: it.client_id,
        client_name: it.clients?.name || null,
        target_channel: it.target_channel,
        current_stage_id: it.current_stage_id,
        updated_at: it.updated_at,
        brief_preview:
          typeof payload.brief_text === "string"
            ? payload.brief_text.slice(0, 160)
            : null,
      };
    }),
  };
}

/** Fields consumed by listMarketingWorkItems; parse once before executing the tool. */
const listMarketingWorkItemsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.marketing_item_status).optional(),
    ),
  }),
);
