import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListProductsArgs = { limit?: number };

/** Preserves the existing list_products executor and side-effect order. */
export async function executeListProducts(
  args: ListProductsArgs,
  context: ToolExecutionContext,
) {
  const input = listProductsInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, active")
    .in("tenant_id", accessibleTenantIds)
    .order("name")
    .limit(input.limit ?? 50);
  if (error) {
    throw error;
  }
  return { count: data.length, products: data };
}

/** Fields consumed by listProducts; parse once before executing the tool. */
const listProductsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
