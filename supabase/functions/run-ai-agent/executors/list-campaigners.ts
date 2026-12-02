import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListCampaignersArgs = { limit?: number };

/** Preserves the existing list_campaigners executor and side-effect order. */
export async function executeListCampaigners(
  args: ListCampaignersArgs,
  context: ToolExecutionContext,
) {
  const input = listCampaignersInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { data, error } = await supabase
    .from("campaigners")
    .select("id, full_name, phone, email, role")
    .in("tenant_id", accessibleTenantIds)
    .order("full_name")
    .limit(input.limit ?? 50);
  if (error) {
    throw error;
  }
  return { count: data.length, campaigners: data };
}

/** Fields consumed by listCampaigners; parse once before executing the tool. */
const listCampaignersInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
