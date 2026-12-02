import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

/** Lists leads within the resolved tenant scope. */
export async function executeListLeads(
  args: { status?: string; limit?: number },
  context: Pick<ToolExecutionContext, "supabase" | "accessibleTenantIds">,
) {
  const { supabase, accessibleTenantIds } = context;
  const input = listLeadsInputSchema.parse(args);

  let query = supabase
    .from("leads")
    .select("id, company_name, contact_name, phone, status, source, created_at")
    .in("tenant_id", accessibleTenantIds)
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 20);
  if (input.status) {
    query = query.eq("status", input.status ?? "");
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return { count: data.length, leads: data };
}

const listLeadsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
    status: optionalToolTextSchema,
  }),
);
