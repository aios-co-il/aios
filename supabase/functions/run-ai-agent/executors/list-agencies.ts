import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListAgenciesArgs = { limit?: number };

/** Preserves the existing list_agencies executor and side-effect order. */
export async function executeListAgencies(
  args: ListAgenciesArgs,
  context: ToolExecutionContext,
) {
  const input = listAgenciesInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { data, error } = await supabase
    .from("agencies")
    .select("id, name, contact_name, phone, email")
    .in("tenant_id", accessibleTenantIds)
    .order("name")
    .limit(input.limit || 50);
  if (error) {
    throw error;
  }
  return { count: data.length, agencies: data };
}

/** Fields consumed by listAgencies; parse once before executing the tool. */
const listAgenciesInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
