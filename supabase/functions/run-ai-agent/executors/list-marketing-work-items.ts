import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { toolNumberSchema } from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";
import { jsonPayloadSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { MarketingWorkItemListRow } from "../tool-contracts-marketing.ts";
import { readMarketingWorkItemPayload } from "../tool-storage-contracts.ts";

type ListMarketingWorkItemsArgs = {
  client_id?: string;
  department?: "copy" | "creative" | "seo";
  status?: string;
  limit?: number;
};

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
    .limit(input.limit ?? 30);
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

const listMarketingWorkItemsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: toolNumberSchema.optional(),
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.marketing_item_status).optional(),
    ),
  }),
);

const optionalText = z.string().nullable();

/** `clients(name)` has no FK behind it in the generated schema, so rows arrive untyped. */
const marketingWorkItemListRowSchema: z.ZodType<
  MarketingWorkItemListRow,
  z.ZodTypeDef,
  unknown
> = z
  .object({
    id: z.string(),
    title: optionalText,
    status: z.enum(Constants.public.Enums.marketing_item_status),
    target_channel: optionalText,
    client_id: optionalText,
    pipeline_id: optionalText,
    current_stage_id: optionalText,
    payload: jsonPayloadSchema,
    updated_at: z.string(),
    clients: z.object({ name: z.string() }).passthrough().nullable(),
  })
  .passthrough();

/** Work items that match the list row shape; malformed rows are skipped. */
export function marketingWorkItemListRows(
  rows: Array<unknown>,
): Array<MarketingWorkItemListRow> {
  return rows.flatMap((row) => {
    const parsed = marketingWorkItemListRowSchema.safeParse(row);
    if (parsed.success) {
      return [parsed.data];
    }
    const itemId =
      row &&
      typeof row === "object" &&
      "id" in row &&
      typeof row.id === "string"
        ? row.id
        : undefined;
    console.warn("Skipping invalid marketing work item", {
      itemId,
      fields: parsed.error.issues.map(({ path }) => path.join(".")),
    });
    return [];
  });
}
