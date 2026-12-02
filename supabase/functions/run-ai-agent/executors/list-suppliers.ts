import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListSuppliersArgs = { limit?: number };

/** Preserves the existing list_suppliers executor and side-effect order. */
export async function executeListSuppliers(
  args: ListSuppliersArgs,
  context: ToolExecutionContext,
) {
  const input = listSuppliersInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { data, error } = await supabase
    .from("suppliers")
    .select("id, name, type, phone, email")
    .in("tenant_id", accessibleTenantIds)
    .order("name")
    .limit(input.limit ?? 50);
  if (error) {
    throw error;
  }
  return { count: data.length, suppliers: data };
}

/** Fields consumed by listSuppliers; parse once before executing the tool. */
const listSuppliersInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
