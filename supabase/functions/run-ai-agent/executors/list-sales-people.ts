import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListSalesPeopleArgs = { limit?: number };

/** Preserves the existing list_sales_people executor and side-effect order. */
export async function executeListSalesPeople(
  args: ListSalesPeopleArgs,
  context: ToolExecutionContext,
) {
  const input = listSalesPeopleInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { data, error } = await supabase
    .from("sales_people")
    .select("id, full_name, phone, email")
    .in("tenant_id", accessibleTenantIds)
    .order("full_name")
    .limit(input.limit || 50);
  if (error) {
    throw error;
  }
  return { count: data.length, sales_people: data };
}

/** Fields consumed by listSalesPeople; parse once before executing the tool. */
const listSalesPeopleInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
