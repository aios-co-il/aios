import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListAutomationsArgs = {
  limit?: number;
  active_only?: boolean;
  name_search?: string;
};

export async function executeListAutomations(
  args: ListAutomationsArgs,
  context: ToolExecutionContext,
) {
  const input = listAutomationsInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  let q = supabase
    .from("automations")
    .select("id, name, description, active, trigger_type, is_flow, updated_at")
    .in("tenant_id", accessibleTenantIds)
    .order("name")
    .limit(input.limit || 50);
  if (args.active_only === true) {
    q = q.eq("active", true);
  }
  if (args.name_search) {
    q = q.ilike("name", `%${args.name_search}%`);
  }
  const { data, error } = await q;
  if (error) {
    throw error;
  }
  return { count: data.length, automations: data };
}

/** Fields consumed by listAutomations; parse once before executing the tool. */
const listAutomationsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
